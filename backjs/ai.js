// Gọi các dịch vụ AI từ server để API key không bao giờ xuống trình duyệt.
// Key được đọc từ backjs/.env (dotenv được nạp trong main.js).

const requireEnv = (name) => {
    const value = process.env[name];
    if(!value) throw new Error(`Thiếu ${name} trong backjs/.env`);
    return value;
}

const readJson = async (res, service) => {
    const data = await res.json().catch(() => null);
    if(!res.ok || !data){
        const detail = data?.error?.message || data?.msg || '';
        throw new Error(`${service} trả về lỗi ${res.status} ${detail}`);
    }
    return data;
}


// Gemini hay báo 503 khi quá tải: thử lại sau 1 giây rồi 3 giây
const fetchWithRetry = async (url,options) => {
    for(const wait of [1000,3000]){
        const res = await fetch(url,options);
        if(res.status !== 503) return res;
        await new Promise(resolve => setTimeout(resolve,wait));
    }
    return fetch(url,options);
}


// config.json = true: bắt buộc Gemini trả về JSON đúng cú pháp
// history: [{role: "user" | "model", text: "..."}]
const askGemini = async ({history = [], message, config = {}}) => {
    const key = requireEnv('GEMINI_API_KEY');
    const model = process.env.GEMINI_MODEL || 'gemini-flash-latest';
    const {temperature, topP, topK, json} = config;

    const res = await fetchWithRetry(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': key
        },
        body: JSON.stringify({
            contents: [...history,{role: 'user',text: message}]
                .map(item => ({role: item.role,parts: [{text: item.text}]})),
            generationConfig: {temperature, topP, topK, responseMimeType: json ? 'application/json' : undefined}
        })
    })

    const data = await readJson(res,'Gemini');
    const parts = data.candidates?.[0]?.content?.parts || [];
    const text = parts.filter(part => !part.thought).map(part => part.text || '').join('');
    if(!text) throw new Error('Gemini không trả về nội dung');
    return text;
}


const askCoze = async (query) => {
    // chưa có token Coze thì dùng Gemini
    if(!process.env.COZE_TOKEN) return askGemini({message: query,config: {json: true}});

    const token = requireEnv('COZE_TOKEN');

    const res = await fetch('https://api.coze.com/open_api/v2/chat',{
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
            bot_id: requireEnv('COZE_BOT_ID'),
            user: 'demo-user',
            query,
            stream: false
        })
    })

    const data = await readJson(res,'Coze');
    const answer = data.messages?.find(message => message.type === 'answer');
    if(!answer) throw new Error(`Coze không trả về câu trả lời ${data.msg || ''}`);
    return answer.content;
}

export {askGemini,askCoze};
