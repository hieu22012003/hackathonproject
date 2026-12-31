// Gọi AI thông qua server, không giữ API key ở trình duyệt

const callApi = async (url,body) => {
    const res = await fetch(url,{
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(body)
    })
    const data = await res.json().catch(() => ({}));
    if(!res.ok) throw new Error(data.error || `Lỗi server ${res.status}`);
    return data.text;
}

// history: [{role: "user" | "model", text: "..."}]
export const askGemini = (message,history = [],config = {}) =>
    callApi('/api/gemini',{message,history,config});

export const askCoze = (message) => callApi('/api/coze',{message});
