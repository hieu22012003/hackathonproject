import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {findUserData,addNewData,findDataId,saveFeedback,findColumnPerson} from './backjs/main.js'
import { sendEmail } from './backjs/email.js';
import { askGemini, AIError } from './backjs/ai.js';
import { RULES, MAX_QUESTIONS, generateQuiz, readResult, writeFeedback } from './backjs/quiz.js';
import { register, login, logout, currentUser, changePassword, forgotPassword, resetPassword } from './backjs/auth.js';
import { listEvents, createEvent, removeEvent } from './backjs/schedule.js';
const app = express()

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename);


app.disable('x-powered-by');
app.use((req,res,next) => {
    res.set({
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'SAMEORIGIN',
        'Referrer-Policy': 'strict-origin-when-cross-origin'
    });
    next();
})

// middleware use statc files
app.use('/css',express.static('./css'))
app.use('/images',express.static('./images',{maxAge: '1d'}))
app.use('/frontjs',express.static('./frontjs'))
app.use(express.json({limit: '2mb'})); // nội dung PDF/Word có thể dài



// set req and render html
app.get(['/','/index.html'],(req,res) => {
    res.sendFile(path.join(__dirname,'public','index.html'));
})

const sendPage = (res,item) => res.sendFile(path.join(__dirname,'public',item.substring(1)));

const htmlFiles = ['/pomodoro.html','/login.html','/forgot.html','/reset.html'];
htmlFiles.forEach((item) => {
    app.get(item,(req,res) => sendPage(res,item))
})




// lỗi database chỉ làm hỏng request đó, không làm dừng server
const safe = (handler) => async (req,res) => {
    try {
        await handler(req,res);
    } catch (error) {
        console.error('Request error:',error.message);
        if(!res.headersSent) res.status(500).send({error: 'Lỗi server hoặc database'});
    }
}


// các trang phải đăng nhập mới xem được
const memberPage = (item) => safe(async (req,res) => {
    if(!await currentUser(req)) return res.redirect('/login.html?next=' + encodeURIComponent(req.originalUrl));
    sendPage(res,item);
})

const memberFiles = ['/quiz.html','/File_Upload.html','/history.html','/API_Converstation.html','/video.html','/calendar.html','/account.html'];
memberFiles.forEach((item) => app.get(item,memberPage(item)))

// các API phải đăng nhập mới gọi được, người dùng nằm trong req.user
const member = (handler) => safe(async (req,res) => {
    req.user = await currentUser(req);
    if(!req.user) return res.status(401).send({error: 'Bạn cần đăng nhập lại'});
    res.set('Cache-Control','no-store'); // không để dữ liệu cá nhân lại trong bộ nhớ đệm
    await handler(req,res);
})


// tài khoản
app.post('/api/register',safe(register));
app.post('/api/login',safe(login));
app.post('/api/logout',safe(logout));
app.post('/api/password',member(changePassword));
app.post('/api/forgot',safe(forgotPassword));
app.post('/api/reset',safe(resetPassword));
app.get('/api/me',safe(async (req,res) => {
    const user = await currentUser(req);
    res.status(200).send({username: user?.Username || null});
}))




// AI: trình duyệt gọi qua đây, API key chỉ nằm ở server
const isText = (value) => typeof value === 'string' && value.trim() !== '';
const badRequest = (res,error) => res.status(400).send({error});

// mỗi người tối đa 10 lượt gọi AI trong một phút, để không dùng hết lượt miễn phí của cả lớp
const aiCalls = new Map();
const allowAI = (personId) => {
    const recent = (aiCalls.get(personId) || []).filter(time => Date.now() - time < 60000);
    if(recent.length >= 10) return false;
    aiCalls.set(personId,[...recent,Date.now()]);
    return true;
}

// handler trả về dữ liệu gửi cho trình duyệt
const sendAI = async (req,res,ask) => {
    if(!allowAI(req.user.PersonId)) return res.status(429).send({error: 'Bạn thao tác hơi nhanh, hãy đợi một phút rồi thử lại'});
    try {
        res.status(200).send(await ask());
    } catch (error) {
        if(!(error instanceof AIError)) throw error;
        console.error('AI error:',error.message,error.detail);
        res.status(502).send({error: error.message});
    }
}


// tạo đề từ chủ đề (topic) hoặc nội dung tài liệu (content)
app.post('/api/quiz',member(async (req,res) => {
    const {type,topic,content} = req.body;
    const count = Number(req.body.count);
    if(!Object.hasOwn(RULES,type) || !Number.isInteger(count) || count < 1 || count > MAX_QUESTIONS)
        return badRequest(res,'Dạng câu hỏi hoặc số câu không hợp lệ');
    if(!isText(topic) && !isText(content)) return badRequest(res,'Hãy nhập chủ đề hoặc chọn tài liệu');
    await sendAI(req,res,() => generateQuiz({
        type,
        count,
        topic: isText(topic) ? topic.slice(0,2000) : '',
        content: isText(content) ? content.slice(0,200000) : ''
    }));
}))


// hỏi đáp
app.post('/api/chat',member(async (req,res) => {
    const {message,history = []} = req.body;
    const validHistory = Array.isArray(history) &&
        history.every(item => ['user','model'].includes(item?.role) && isText(item.text));
    if(!isText(message) || message.length > 20000 || !validHistory) return badRequest(res,'Nội dung gửi lên không hợp lệ');
    await sendAI(req,res,async () => ({text: await askGemini({
        message,
        history: history.slice(-20),
        system: 'Bạn là gia sư của học sinh Việt Nam. Trả lời bằng tiếng Việt, chính xác, dễ hiểu, giải thích từng bước khi cần. '
            + 'Không chắc thì nói là không chắc. Viết công thức bằng ký tự thường như x², √2, không dùng LaTeX hay bảng.'
    })}));
}))


// tóm tắt video YouTube
const youtubeId = (value) => {
    if(!isText(value)) return null;
    const match = value.trim().match(/^(?:(?:https?:\/\/)?(?:(?:www|m)\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/))?([\w-]{11})(?:[?&#/].*)?$/);
    return match ? match[1] : null;
}

app.post('/api/video',member(async (req,res) => {
    const id = youtubeId(req.body.url);
    if(!id) return badRequest(res,'Link YouTube không hợp lệ');
    await sendAI(req,res,async () => ({id,text: await askGemini({
        videoUrl: `https://www.youtube.com/watch?v=${id}`,
        message: 'Tóm tắt video này bằng tiếng Việt cho học sinh, khoảng 300-500 từ. '
            + 'Gồm 3 phần với tiêu đề "## ": "Nội dung chính", "Các ý quan trọng" (gạch đầu dòng "- "), "Cần ghi nhớ". '
            + 'Chỉ dựa vào nội dung video. Không dùng LaTeX hay bảng.'
    })}));
}))




// kết quả làm bài
const summary = (row) => {
    const {type,subject,class: grade} = JSON.parse(row.User_Data);
    return {
        id: row.DataId,
        date: row.CreatedAt,
        topic: row.User_Question,
        type,
        subject,
        class: grade,
        total: row.Number_Of_Question,
        correct: row.Correct_Questions
    };
}

// tìm bài làm theo id trên đường dẫn, chỉ của chính người này
const ownResult = async (req,res) => {
    const [row] = /^\d{1,9}$/.test(req.params.id)
        ? await findDataId(req.params.id,req.user.PersonId) : [];
    if(!row) res.status(404).send({error: 'Không tìm thấy bài làm'});
    return row;
}

app.post('/api/results',member(async (req,res) => {
    const result = readResult(req.body);
    if(!result) return badRequest(res,'Bài làm không hợp lệ');
    const total = result.quiz.questions.length;
    const id = await addNewData(req.user.PersonId,JSON.stringify(result.quiz),result.correct / total * 10,
        total,result.correct,result.topic,'',JSON.stringify(result.selected));
    res.status(200).send({id,total,correct: result.correct});
}))

app.get('/api/results',member(async (req,res) => {
    res.status(200).send((await findUserData(req.user.PersonId)).map(summary));
}))

app.get('/api/results/:id',member(async (req,res) => {
    const row = await ownResult(req,res);
    if(!row) return;
    res.status(200).send({
        ...summary(row),
        questions: JSON.parse(row.User_Data).questions,
        selected: JSON.parse(row.True_False),
        feedback: row.AI_Res
    });
}))

// nhận xét của AI: viết một lần rồi lưu lại
app.post('/api/results/:id/feedback',member(async (req,res) => {
    const row = await ownResult(req,res);
    if(!row) return;
    if(row.AI_Res) return res.status(200).send({text: row.AI_Res});
    await sendAI(req,res,async () => {
        const text = await writeFeedback({quiz: JSON.parse(row.User_Data),selected: JSON.parse(row.True_False)});
        await saveFeedback(row.DataId,req.user.PersonId,text);
        return {text};
    });
}))

// lịch học
app.get('/api/events',member(listEvents));
app.post('/api/events',member(createEvent));
app.delete('/api/events/:id',member(removeEvent));

app.get('/history.html/:id',memberPage('/history_render.html'))



app.get('*', (req,res) => {
    if(req.path.startsWith('/api/')) return res.status(404).send({error: 'Không tìm thấy'});
    res.status(404).sendFile(path.join(__dirname,'public','404.html'));
})

// dữ liệu gửi lên quá lớn hoặc không phải JSON
app.use((error,req,res,next) => {
    if(res.headersSent) return next(error);
    const status = error.status || 500;
    if(status === 500) console.error('Request error:',error.message);
    res.status(status).send({error: status === 413 ? 'Nội dung gửi lên quá lớn' : 'Yêu cầu không hợp lệ'});
})



//get email
const getEmailAdr = async () => {
    const res = await findColumnPerson('Email');
    res.forEach(async (item) => {
        await sendEmail(item.Email);
    })
}


// send email per day
// const sendPerDay =  setInterval(getEmailAdr,60000)

// server port
const port = process.env.PORT || 5500;
app.listen(port,() => console.log(`Gen AI Edu: http://localhost:${port}`));
