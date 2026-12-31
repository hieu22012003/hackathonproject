// Đăng ký, đăng nhập và phiên đăng nhập.
// Trình duyệt chỉ giữ một mã ngẫu nhiên trong cookie httpOnly, database chỉ lưu bản băm của mã đó.
import { createHash, randomBytes } from 'crypto';
import {createUser,findUser,createSession,findSession,deleteSession,
    findUsersByEmail,createReset,useReset,updatePassword} from './main.js';
import { canSendEmail,sendResetEmail } from './email.js';

const COOKIE = 'gae_session';
const SESSION_MS = 7 * 24 * 60 * 60 * 1000; // 7 ngày
const cookieOptions = {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production', // cần HTTPS khi đưa lên mạng
    path: '/'
}

const hashToken = (token) => createHash('sha256').update(token).digest('hex');

const readToken = (req) => {
    const pair = (req.headers.cookie || '').split(';').map(item => item.trim())
        .find(item => item.startsWith(`${COOKIE}=`));
    return pair ? pair.slice(COOKIE.length + 1) : null;
}

const startSession = async(res,user) => {
    const token = randomBytes(32).toString('base64url');
    await createSession(hashToken(token),user.PersonId,new Date(Date.now() + SESSION_MS));
    res.cookie(COOKIE,token,{...cookieOptions,maxAge: SESSION_MS});
    res.status(200).send({username: user.Username});
}

// trả về {PersonId, Username} hoặc null
const currentUser = async(req) => {
    const token = readToken(req);
    return token ? findSession(hashToken(token)) : null;
}


// đếm số lần trong 15 phút gần nhất của mỗi địa chỉ IP
const WINDOW_MS = 15 * 60 * 1000;
const recent = (counter,ip) => {
    const list = (counter.get(ip) || []).filter(time => Date.now() - time < WINDOW_MS);
    if(list.length) counter.set(ip,list);
    else counter.delete(ip);
    return list;
}
const count = (counter,ip) => counter.set(ip,[...recent(counter,ip),Date.now()]);

const MAX_FAILS = 10; // chặn dò mật khẩu
const MAX_EMAILS = 5; // chặn gửi email liên tục
const fails = new Map();
const emails = new Map();


const text = (value) => typeof value === 'string' ? value.trim() : '';
const isPassword = (value) => typeof value === 'string' && value.length >= 8 && value.length <= 128;
const PASSWORD_RULE = 'Mật khẩu cần từ 8 đến 128 ký tự';

const register = async(req,res) => {
    const username = text(req.body.username);
    const email = text(req.body.email);
    const password = req.body.password;

    if(!/^[\p{L}\p{N}_.-]{3,30}$/u.test(username))
        return res.status(400).send({error: 'Tên đăng nhập cần 3–30 ký tự, chỉ gồm chữ, số và _ . -'});
    if(email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
        return res.status(400).send({error: 'Email không hợp lệ'});
    if(!isPassword(password)) return res.status(400).send({error: PASSWORD_RULE});

    const user = await createUser(username,password,email);
    if(!user) return res.status(409).send({error: 'Tên đăng nhập này đã có người dùng'});
    await startSession(res,user);
}

const login = async(req,res) => {
    if(recent(fails,req.ip).length >= MAX_FAILS)
        return res.status(429).send({error: 'Sai quá nhiều lần, hãy thử lại sau 15 phút'});

    const {password} = req.body;
    const user = typeof password === 'string' && password.length <= 128
        ? await findUser(text(req.body.username),password) : null;
    if(!user){
        count(fails,req.ip);
        return res.status(401).send({error: 'Sai tên đăng nhập hoặc mật khẩu'});
    }
    fails.delete(req.ip);
    await startSession(res,user);
}

const logout = async(req,res) => {
    const token = readToken(req);
    if(token) await deleteSession(hashToken(token));
    res.clearCookie(COOKIE,cookieOptions);
    res.status(200).send({ok: true});
}

// đổi mật khẩu khi đang đăng nhập
const changePassword = async(req,res) => {
    if(recent(fails,req.ip).length >= MAX_FAILS)
        return res.status(429).send({error: 'Sai quá nhiều lần, hãy thử lại sau 15 phút'});
    const {password,newPassword} = req.body;
    if(!isPassword(newPassword)) return res.status(400).send({error: PASSWORD_RULE});
    if(!isPassword(password) || !await findUser(req.user.Username,password)){
        count(fails,req.ip);
        return res.status(400).send({error: 'Mật khẩu hiện tại không đúng'});
    }
    await updatePassword(req.user.PersonId,newPassword);
    await startSession(res,req.user); // thiết bị này vẫn đăng nhập
}


// Quên mật khẩu: gửi link có mã dùng một lần, hết hạn sau 30 phút
const RESET_MS = 30 * 60 * 1000;

const sendResets = async(email) => {
    // địa chỉ web lấy từ cấu hình, không lấy từ request vì có thể bị giả
    const base = process.env.APP_URL || `http://localhost:${process.env.PORT || 5500}`;
    for(const user of await findUsersByEmail(email)){
        const token = randomBytes(32).toString('base64url');
        await createReset(hashToken(token),user.PersonId,new Date(Date.now() + RESET_MS));
        await sendResetEmail(user.Email,user.Username,`${base}/reset.html#${token}`);
    }
}

const forgotPassword = async(req,res) => {
    if(!canSendEmail()) return res.status(503).send({error: 'Web chưa bật gửi email, hãy liên hệ người quản lý để lấy lại mật khẩu'});
    if(recent(emails,req.ip).length >= MAX_EMAILS)
        return res.status(429).send({error: 'Bạn đã yêu cầu nhiều lần, hãy thử lại sau 15 phút'});
    const email = text(req.body.email);
    if(!email || email.length > 254) return res.status(400).send({error: 'Email không hợp lệ'});
    count(emails,req.ip);
    // trả lời ngay và giống nhau, để không lộ email nào đã đăng ký
    sendResets(email).catch(error => console.error('Reset email error:',error.message));
    res.status(200).send({ok: true});
}

const resetPassword = async(req,res) => {
    const {token,password} = req.body;
    if(!isPassword(password)) return res.status(400).send({error: PASSWORD_RULE});
    const personId = typeof token === 'string' ? await useReset(hashToken(token)) : null;
    if(!personId) return res.status(400).send({error: 'Link đã hết hạn hoặc đã được dùng, hãy yêu cầu link mới'});
    await updatePassword(personId,password);
    res.status(200).send({ok: true});
}

export {register,login,logout,currentUser,changePassword,forgotPassword,resetPassword};
