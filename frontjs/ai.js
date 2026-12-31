// Gọi AI thông qua server, không giữ API key ở trình duyệt

const callApi = async (url,body) => {
    const res = await fetch(url,{
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(body)
    })
    const data = await res.json().catch(() => ({}));
    if(!res.ok) throw new Error(data.error || `Lỗi server ${res.status}`);
    return data.result;
}

// history: [{role: "user" | "assistant", content: "..."}]
export const askClaude = (message,history = []) => callApi('/api/chat',{message,history});

// trả về [{subject, class}, {question, answers}, ...]
export const createQuiz = (message) => callApi('/api/quiz',{message});
