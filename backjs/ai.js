// Gọi Claude từ server để API key không bao giờ xuống trình duyệt.
// ANTHROPIC_API_KEY được đọc từ backjs/.env (dotenv được nạp trong main.js).
import Anthropic from '@anthropic-ai/sdk';

let client;
const getClient = () => {
    // dòng để trống trong .env nghĩa là chưa cấu hình
    if(!process.env.ANTHROPIC_API_KEY) delete process.env.ANTHROPIC_API_KEY;
    client ??= new Anthropic();
    return client;
}

const QUIZ_SCHEMA = {
    type: 'object',
    properties: {
        subject: {type: 'string', description: 'Môn học'},
        class: {type: 'string', description: 'Lớp mấy, ví dụ: Lớp 11'},
        questions: {
            type: 'array',
            items: {
                type: 'object',
                properties: {
                    question: {type: 'string'},
                    answers: {
                        type: 'array',
                        description: 'Đúng 4 đáp án',
                        items: {
                            type: 'object',
                            properties: {
                                text: {type: 'string'},
                                correct: {type: 'boolean'}
                            },
                            required: ['text','correct'],
                            additionalProperties: false
                        }
                    }
                },
                required: ['question','answers'],
                additionalProperties: false
            }
        }
    },
    required: ['subject','class','questions'],
    additionalProperties: false
}

const explainError = (error) => {
    if(error instanceof Anthropic.AuthenticationError) return 'ANTHROPIC_API_KEY không hợp lệ';
    if(error instanceof Anthropic.RateLimitError) return 'Claude đang quá tải lượt gọi, hãy thử lại sau';
    if(error instanceof Anthropic.APIConnectionError) return 'Không kết nối được tới Claude';
    if(error instanceof Anthropic.APIError) return `Claude trả về lỗi ${error.status}: ${error.message}`;
    if(!process.env.ANTHROPIC_API_KEY) return 'Thiếu ANTHROPIC_API_KEY trong backjs/.env';
    return error.message;
}

const ask = async (messages,format) => {
    let response;
    try {
        response = await getClient().beta.messages.stream({
            model: process.env.CLAUDE_MODEL || 'claude-opus-5-6',
            max_tokens: 64000,
            output_config: {effort: 'medium', ...(format && {format})},
            // nếu bộ lọc an toàn từ chối, API tự thử lại bằng model khác
            betas: ['server-side-fallback-2026-07-01'],
            fallbacks: 'default',
            messages
        }).finalMessage();
    } catch (error) {
        throw new Error(explainError(error),{cause: error});
    }

    if(response.stop_reason === 'refusal') throw new Error('Claude từ chối trả lời nội dung này');
    if(response.stop_reason !== 'end_turn') throw new Error('Claude chưa trả lời trọn vẹn, hãy thử lại');
    return response.content.filter(block => block.type === 'text').map(block => block.text).join('');
}


// history: [{role: "user" | "assistant", content: "..."}]
const askClaude = (message,history = []) => ask([...history,{role: 'user',content: message}]);

// trả về [{subject, class}, {question, answers}, ...] như frontend đang dùng
const createQuiz = async (message) => {
    const text = await ask([{role: 'user',content: message}],{type: 'json_schema',schema: QUIZ_SCHEMA});
    const {questions,...info} = JSON.parse(text);
    return [info,...questions];
}

export {askClaude,createQuiz};
