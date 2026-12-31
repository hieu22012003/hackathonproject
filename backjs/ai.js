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


// history: [{role: "user" | "model", text: "..."}]
const askGemini = async ({history = [], message, config = {}}) => {
    const key = requireEnv('GEMINI_API_KEY');
    const model = process.env.GEMINI_MODEL || 'gemini-flash-latest';
    const {temperature, topP, topK} = config;

    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': key
        },
        body: JSON.stringify({
            contents: [...history,{role: 'user',text: message}]
                .map(item => ({role: item.role,parts: [{text: item.text}]})),
            generationConfig: {temperature, topP, topK}
        })
    })

    const data = await readJson(res,'Gemini');
    const parts = data.candidates?.[0]?.content?.parts || [];
    const text = parts.filter(part => !part.thought).map(part => part.text || '').join('');
    if(!text) throw new Error('Gemini không trả về nội dung');
    return text;
}


const askCoze = async (query) => {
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
