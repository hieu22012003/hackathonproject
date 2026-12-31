import fs from 'fs';
import { randomBytes, scrypt, timingSafeEqual } from 'crypto';
import { promisify } from 'util';
import pg from 'pg';
import dotenv from 'dotenv'
dotenv.config({path: "./backjs/.env"});


// Supabase (PostgreSQL), kiểm tra chứng chỉ bằng CA công khai của Supabase
const conn = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: {ca: fs.readFileSync(new URL('./supabase-ca.crt',import.meta.url),'utf8')},
    max: 5,
    connectionTimeoutMillis: 10000
})

// kết nối rảnh bị ngắt: pool tự mở lại, không để server dừng
conn.on('error',(error) => console.error('Database error:',error.message));

const query = async(sql,params) => {
    if(!process.env.DATABASE_URL) throw new Error('Thiếu DATABASE_URL trong backjs/.env');
    return (await conn.query(sql,params)).rows;
}

// PostgreSQL không lưu được ký tự NUL, có thể gặp trong nội dung PDF
const cleanText = (value) => typeof value === 'string' ? value.replaceAll('\0','') : value;


// mật khẩu lưu dạng "scrypt$salt$hash", không bao giờ lưu bản gốc
const scryptAsync = promisify(scrypt);

const hashPassword = async(password) => {
    const salt = randomBytes(16);
    const hash = await scryptAsync(password,salt,32);
    return `scrypt$${salt.toString('base64')}$${hash.toString('base64')}`;
}

const checkPassword = async(password,stored) => {
    const [type,salt,hash] = stored.split('$');
    if(type !== 'scrypt' || !salt || !hash) return false;
    const actual = await scryptAsync(password,Buffer.from(salt,'base64'),32);
    return timingSafeEqual(actual,Buffer.from(hash,'base64'));
}


// create user, trả về null nếu username đã có người dùng
const createUser = async(username,password,email) => {
    const res = await query(`INSERT INTO gen_ai_edu.people("Username","Pass","Email")
        VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING "PersonId","Username"`,
        [username,await hashPassword(password),email]);
    return res[0] || null;
}

// tìm người dùng theo username và mật khẩu, trả về null nếu sai
const findUser = async(username,password) => {
    const [user] = await query(`SELECT "PersonId","Username","Pass" FROM gen_ai_edu.people
        WHERE lower("Username") = lower($1)`,[cleanText(username)])
    if(!user || !await checkPassword(password,user.Pass)) return null;
    return {PersonId: user.PersonId,Username: user.Username};
}


// phiên đăng nhập
const createSession = async(tokenHash,personId,expiresAt) => {
    await query(`DELETE FROM gen_ai_edu.sessions WHERE "ExpiresAt" < now()`);
    await query(`INSERT INTO gen_ai_edu.sessions("TokenHash","PersonId","ExpiresAt")
        VALUES($1,$2,$3)`,[tokenHash,personId,expiresAt]);
}

const findSession = async(tokenHash) => {
    const [user] = await query(`SELECT p."PersonId",p."Username" FROM gen_ai_edu.sessions s
        JOIN gen_ai_edu.people p USING("PersonId")
        WHERE s."TokenHash" = $1 AND s."ExpiresAt" > now()`,[tokenHash]);
    return user || null;
}

const deleteSession = async(tokenHash) => {
    await query(`DELETE FROM gen_ai_edu.sessions WHERE "TokenHash" = $1`,[tokenHash]);
}


// find user data
const findUserData = async(id) => query(`SELECT * FROM gen_ai_edu."userData"
    WHERE "PersonId" = $1 ORDER BY "DataId" DESC`,[id]);

// add new data
const addNewData = async(PersonId,User_Data,Score,Number_Of_Question,Correct_Questions,User_Question,AI_res,trueFalse) => {
    const [row] = await query(`INSERT INTO gen_ai_edu."userData"
        ("PersonId","User_Data","Score","Number_Of_Question","Correct_Questions","User_Question","AI_Res","True_False")
        VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING "DataId"`,
        [PersonId,User_Data,Math.round(Score),Number_Of_Question,Correct_Questions,User_Question,AI_res,trueFalse].map(cleanText));
    return row.DataId;
}

// lưu nhận xét của AI cho bài làm
const saveFeedback = async(id,personId,text) => {
    await query(`UPDATE gen_ai_edu."userData" SET "AI_Res" = $3
        WHERE "DataId" = $1 AND "PersonId" = $2`,[id,personId,cleanText(text)]);
}

// find data via id, chỉ trả về nếu bài làm thuộc về người dùng này
const findDataId = async(id,personId) => query(`SELECT * FROM gen_ai_edu."userData"
    WHERE "DataId" = $1 AND "PersonId" = $2`,[id,personId]);


// lịch học
const findEvents = async(personId) => query(`SELECT "EventId" AS id,"Title" AS title,"Weekly" AS weekly,
    to_char("Day",'YYYY-MM-DD') AS day,to_char("StartTime",'HH24:MI') AS start,to_char("EndTime",'HH24:MI') AS "end"
    FROM gen_ai_edu.events WHERE "PersonId" = $1 ORDER BY "StartTime","EventId"`,[personId]);

const addEvent = async(personId,{title,day,start,end,weekly}) => {
    const [row] = await query(`INSERT INTO gen_ai_edu.events("PersonId","Title","Day","StartTime","EndTime","Weekly")
        VALUES($1,$2,$3,$4,$5,$6) RETURNING "EventId"`,[personId,cleanText(title),day,start,end,weekly]);
    return row.EventId;
}

const deleteEvent = async(id,personId) => (await query(`DELETE FROM gen_ai_edu.events
    WHERE "EventId" = $1 AND "PersonId" = $2 RETURNING "EventId"`,[id,personId])).length > 0;


// đổi và đặt lại mật khẩu
const findUsersByEmail = async(email) => query(`SELECT "PersonId","Username","Email" FROM gen_ai_edu.people
    WHERE lower("Email") = lower($1) LIMIT 5`,[cleanText(email)]);

const createReset = async(tokenHash,personId,expiresAt) => {
    await query(`DELETE FROM gen_ai_edu.password_resets WHERE "PersonId" = $1 OR "ExpiresAt" < now()`,[personId]);
    await query(`INSERT INTO gen_ai_edu.password_resets("TokenHash","PersonId","ExpiresAt")
        VALUES($1,$2,$3)`,[tokenHash,personId,expiresAt]);
}

// mã chỉ dùng được một lần: xoá và lấy người dùng trong cùng một lệnh
const useReset = async(tokenHash) => {
    const [row] = await query(`DELETE FROM gen_ai_edu.password_resets
        WHERE "TokenHash" = $1 AND "ExpiresAt" > now() RETURNING "PersonId"`,[tokenHash]);
    return row?.PersonId || null;
}

// đổi mật khẩu và đăng xuất khỏi mọi thiết bị
const updatePassword = async(personId,password) => {
    await query(`UPDATE gen_ai_edu.people SET "Pass" = $2 WHERE "PersonId" = $1`,[personId,await hashPassword(password)]);
    await query(`DELETE FROM gen_ai_edu.sessions WHERE "PersonId" = $1`,[personId]);
}


/// find Column this one just for backend and server
const findColumnPerson = async(column) => query(`SELECT ${pg.escapeIdentifier(column)} FROM gen_ai_edu.people`);


export {findUser,findUserData,addNewData,saveFeedback,createUser,findDataId,findColumnPerson,createSession,findSession,deleteSession,
    findEvents,addEvent,deleteEvent,findUsersByEmail,createReset,useReset,updatePassword};
