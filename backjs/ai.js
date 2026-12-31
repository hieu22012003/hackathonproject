// Gọi các dịch vụ AI từ server để API key không bao giờ xuống trình duyệt.
// Key được đọc từ backjs/.env (dotenv được nạp trong main.js).

// message của AIError được hiện cho người dùng, chi tiết chỉ ghi ở log server
class AIError extends Error {
    constructor(message,detail = ''){
        super(message);
        this.detail = detail;
    }
}

const requireEnv = (name) => {
    const value = process.env[name];
    if(!value) throw new AIError(`Thiếu ${name} trong backjs/.env`);
    return value;
}

const readJson = async (res,service) => {
    const data = await res.json().catch(() => null);
    if(res.ok && data) return data;
    const detail = `${service} ${res.status} ${data?.error?.message || data?.msg || ''}`;
    if(res.status === 429) throw new AIError('AI đã hết lượt miễn phí tạm thời, hãy đợi khoảng một phút rồi thử lại',detail);
    if(res.status === 503) throw new AIError('AI đang quá tải, hãy thử lại sau ít phút',detail);
    throw new AIError('AI không xử lý được yêu cầu này',detail);
}

const request = async (url,options) => {
    try {
        return await fetch(url,{...options,signal: AbortSignal.timeout(120000)});
    } catch (error) {
        if(error.name === 'TimeoutError') throw new AIError('AI trả lời quá lâu, hãy thử lại');
        throw new AIError('Không kết nối được tới AI',error.message);
    }
}

// Gemini hay báo 503 khi quá tải: thử lại sau 1 giây rồi 3 giây
const requestWithRetry = async (url,options) => {
    for(const wait of [1000,3000]){
        const res = await request(url,options);
        if(res.status !== 503) return res;
        await new Promise(resolve => setTimeout(resolve,wait));
    }
    return request(url,options);
}


// AI đôi khi vẫn viết LaTeX dù đã dặn: đổi các ký hiệu thường gặp sang chữ thường
const SYMBOLS = {
    Delta: 'Δ',alpha: 'α',beta: 'β',gamma: 'γ',lambda: 'λ',pi: 'π',omega: 'ω',theta: 'θ',varphi: 'φ',
    times: '×',cdot: '·',div: '÷',pm: '±',neq: '≠',ne: '≠',leq: '≤',le: '≤',geq: '≥',ge: '≥',approx: '≈',
    infty: '∞',in: '∈',rightarrow: '→',to: '→',Rightarrow: '⇒',Leftrightarrow: '⇔',circ: '°'
}
const SUPERSCRIPT = {0: '⁰',1: '¹',2: '²',3: '³',4: '⁴',5: '⁵',6: '⁶',7: '⁷',8: '⁸',9: '⁹','-': '⁻','+': '⁺',n: 'ⁿ'};

const plainMath = (text) => text.replace(/\$\$([^$]+)\$\$|\$([^$\n]+)\$/g,(all,block,inline) => {
    const body = block ?? inline;
    // "$5 và $" là tiền, không phải công thức
    if(!/[\\^_=<>+]|^\s*[A-Za-z]\w?\s*$/.test(body)) return all;
    return body
        .replace(/\\d?frac\{([^{}]+)\}\{([^{}]+)\}/g,'($1)/($2)')
        .replace(/\\sqrt\{([^{}]+)\}/g,'√($1)')
        .replace(/\\(?:text|mathrm|mathbb)\{([^{}]*)\}/g,'$1')
        .replace(/\\([A-Za-z]+)/g,(command,name) => SYMBOLS[name] ?? name)
        .replace(/\^\{?([-+]?\d+|n)\}?/g,(_,power) => [...power].map(c => SUPERSCRIPT[c]).join(''))
        .replace(/[{}]|\\[,;! ]/g,'');
});


// history: [{role: "user" | "model", text: "..."}]
// schema: bắt buộc Gemini trả về JSON đúng cấu trúc này
// videoUrl: link YouTube công khai, Gemini tự xem video
const askGemini = async ({message,history = [],system,schema,videoUrl}) => {
    const key = requireEnv('GEMINI_API_KEY');
    const model = process.env.GEMINI_MODEL || 'gemini-flash-lite-latest';

    const parts = [{text: message}];
    if(videoUrl) parts.unshift({fileData: {fileUri: videoUrl}});

    const res = await requestWithRetry(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{
        method: 'POST',
        headers: {'Content-Type': 'application/json','x-goog-api-key': key},
        body: JSON.stringify({
            systemInstruction: system ? {parts: [{text: system}]} : undefined,
            contents: [
                ...history.map(item => ({role: item.role,parts: [{text: item.text}]})),
                {role: 'user',parts}
            ],
            generationConfig: {
                responseMimeType: schema ? 'application/json' : undefined,
                responseSchema: schema,
                mediaResolution: videoUrl ? 'MEDIA_RESOLUTION_LOW' : undefined
            }
        })
    })

    const data = await readJson(res,'Gemini');
    const text = (data.candidates?.[0]?.content?.parts || [])
        .filter(part => !part.thought).map(part => part.text || '').join('');
    if(!text) throw new AIError('AI không trả về nội dung, hãy thử lại',JSON.stringify(data.promptFeedback || data.candidates?.[0]?.finishReason));
    return schema ? text : plainMath(text);
}


const askCoze = async (query) => {
    const res = await request('https://api.coze.com/open_api/v2/chat',{
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${requireEnv('COZE_TOKEN')}`
        },
        body: JSON.stringify({
            bot_id: requireEnv('COZE_BOT_ID'),
            user: 'gen-ai-edu',
            query,
            stream: false
        })
    })

    const data = await readJson(res,'Coze');
    const answer = data.messages?.find(message => message.type === 'answer');
    if(!answer) throw new AIError('AI không trả về nội dung, hãy thử lại',`Coze ${data.msg || ''}`);
    return answer.content;
}

export {askGemini,askCoze,plainMath,AIError};
