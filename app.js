import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {findUser,findUserData,addNewData,createUser, findDataId, findColumnPerson}from './backjs/main.js'
import { percentScore } from './backjs/caculator.js';
import { sendEmail } from './backjs/email.js';
import { askGemini, askCoze } from './backjs/ai.js';
const app = express()

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename);


// middleware use statc files
app.use('/css',express.static('./css'))
app.use('/images',express.static('./images'))
app.use('/frontjs',express.static('./frontjs'))
app.use('/Video',express.static('/Video'))
app.use(express.json({limit: '2mb'})); // nội dung PDF/Word có thể dài



// set req and render html
app.get(['/','/index.html'],(req,res) => {
    res.sendFile(path.join(__dirname,'public','index.html'));
})

const htmlFiles = ['/quiz.html','/pomodoro.html','/File_Upload.html','/history.html','/calendar.html','/API_Converstation.html'];
htmlFiles.forEach((item) => {
    app.get(item,(req,res) => {
        res.sendFile(path.join(__dirname,'public',item.substring(1)));
    })
})




// AI: trình duyệt gọi qua đây, API key chỉ nằm ở server
const isText = (value) => typeof value === 'string' && value.trim() !== '';

const sendAI = async (res,ask) => {
    try {
        res.status(200).send({text: await ask()});
    } catch (error) {
        console.error('AI error:',error.message);
        res.status(502).send({error: error.message});
    }
}

app.post('/api/gemini',(req,res) => {
    const {message,history = [],config = {}} = req.body;
    const validHistory = Array.isArray(history) &&
        history.every(item => ['user','model'].includes(item?.role) && isText(item.text));
    if(!isText(message) || !validHistory){
        return res.status(400).send({error: 'Nội dung gửi lên không hợp lệ'});
    }
    sendAI(res,() => askGemini({message,history,config: config || {}}));
})

app.post('/api/coze',(req,res) => {
    const {message} = req.body;
    if(!isText(message)) return res.status(400).send({error: 'Nội dung gửi lên không hợp lệ'});
    sendAI(res,() => askCoze(message));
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


// tài khoản gửi kèm trong mỗi request, không lưu chung trên server
const readAccount = (id) => {
    if(!isText(id?.username) || !isText(id?.password)) return null;
    return {username: id.username,password: id.password,email: isText(id.email) ? id.email : ''};
}


// get request from quiz.html
app.post('/quiz.html',safe(async (req,res) => {

    //get req data
    const userReqBack = req.body.data;
    const account = readAccount(userReqBack?.id);
    if(!account) return res.status(400).send({error: 'Thiếu tên đăng nhập hoặc mật khẩu'});
    const {username,password,email} = account;
    const userData = userReqBack.User_Data;
    const correctAns = userReqBack.User_Correct;
    const totalQues = userReqBack.User_Total;
    const score = userReqBack.User_Score;
    const userQues = userReqBack.User_Questions;
    const AI_Res = userReqBack.AI_res;
    const trueFalse = userReqBack.True_False;


    let checkUser = await findUser(username,password);

    // check if user exist
    if(checkUser === -1){
        // create va tim lai id user
        await createUser(username,password,email);
        checkUser = await findUser(username,password);

        await addNewData(checkUser,JSON.stringify(userData),score,totalQues,correctAns,userQues,AI_Res,trueFalse.toString())

    }else{

        // add new databases
        await addNewData(checkUser,JSON.stringify(userData),score,totalQues,correctAns,userQues,AI_Res,trueFalse.toString())
    }

    res.status(200).send({saved: true});
}))



//send user data back
app.post('/history',safe(async (req,res) => {
    const account = readAccount(req.body.id);
    if(!account) return res.status(400).send({error: 'Thiếu tên đăng nhập hoặc mật khẩu'});
    const {username,password} = account;
    const scoreByPercent = []

    // check if user exit
    let id = await findUser(username,password)
    if(id === -1){
        res.status(200).send([]);
        return;
    }
    const userData = await findUserData(id);
    if(userData.length === 0){
        res.status(200).send([]);
        return
    }


    // caculate percent correct
    userData.forEach(item => {
        let temp = percentScore(item.Number_Of_Question,item.Correct_Questions)
        scoreByPercent.push(temp.toFixed(2));
    })
    
    //send userdata back
    userData.push({percentScore: scoreByPercent});
    res.status(200).send(userData);
}))



app.get('/history.html/:id',async(req,res) => {
    res.status(200).sendFile(path.join(__dirname,'public','history_render.html'))
    
})


//get single history id
app.post('/history.html/:id/singleid',safe(async(req,res) => {
    const account = readAccount(req.body.id);
    const personId = account ? await findUser(account.username,account.password) : -1;
    const data = personId !== -1 && /^\d{1,9}$/.test(req.params.id)
        ? await findDataId(req.params.id,personId) : [];
    if(data.length === 0) return res.status(404).send({error: 'Không tìm thấy bài làm'});
    res.status(200).send(data)
}))



app.get('*', (req,res) => {
    res.status(404).send('Page not found');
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
app.listen(5500,() => console.log('server listening at port 5500'));