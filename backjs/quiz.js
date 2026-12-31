// Tạo đề, kiểm tra đề và viết nhận xét bài làm
import { askGemini,askCoze,AIError } from './ai.js';
import { isCorrect } from '../frontjs/scoring.js';

const MAX_QUESTIONS = 50;

const RULES = {
    'Multiple Choice': 'Mỗi câu có đúng 4 đáp án, trong đó chỉ 1 đáp án đúng.',
    'Multiple Response': 'Mỗi câu có đúng 4 đáp án, trong đó có 2 hoặc 3 đáp án đúng, còn lại sai.',
    'True or False': 'Mỗi câu là một chủ đề hoặc tình huống ngắn, kèm đúng 4 phát biểu (answers) để học sinh xét từng ý đúng hay sai. Số ý đúng thay đổi giữa các câu.'
}

const SCHEMA = {
    type: 'OBJECT',
    required: ['subject','class','questions'],
    properties: {
        subject: {type: 'STRING'},
        class: {type: 'STRING'},
        questions: {type: 'ARRAY',items: {
            type: 'OBJECT',
            required: ['question','answers'],
            properties: {
                question: {type: 'STRING'},
                answers: {type: 'ARRAY',items: {
                    type: 'OBJECT',
                    required: ['text','correct'],
                    properties: {text: {type: 'STRING'},correct: {type: 'BOOLEAN'}}
                }}
            }
        }}
    }
}

const isText = (value) => typeof value === 'string' && value.trim() !== '';

// câu hỏi có đúng cấu trúc và đúng luật của dạng bài không
const isValidQuestion = (type,item) => {
    if(!isText(item?.question) || !Array.isArray(item.answers)) return false;
    if(item.answers.length !== 4) return false;
    if(!item.answers.every(a => isText(a?.text) && typeof a.correct === 'boolean')) return false;
    const right = item.answers.filter(a => a.correct).length;
    if(type === 'Multiple Choice') return right === 1;
    if(type === 'Multiple Response') return right >= 2 && right <= 3;
    return true;
}

const shuffle = (list) => {
    const copy = [...list];
    for(let i = copy.length - 1;i > 0;i--){
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i],copy[j]] = [copy[j],copy[i]];
    }
    return copy;
}

const parseQuiz = (text) => {
    try {
        return JSON.parse(text.replace(/```(json)?/g,'').trim());
    } catch {
        return {};
    }
}

const buildPrompt = ({type,count,topic,content,used}) => [
    `Tạo chính xác ${count} câu hỏi trắc nghiệm cho học sinh Việt Nam, bằng tiếng Việt (trừ khi nội dung là môn ngoại ngữ).`,
    RULES[type],
    'Kiến thức phải chính xác. Đáp án sai phải hợp lý. Không đánh số câu, không thêm A/B/C/D vào đáp án.',
    'Viết công thức bằng ký tự thường như x², √2, H₂O, không dùng LaTeX.',
    'Trả về JSON: {"subject":"tên môn học","class":"Lớp ...","questions":[{"question":"...","answers":[{"text":"...","correct":true}]}]}',
    used.length ? `Không lặp lại các câu sau:\n${used.join('\n')}` : '',
    content ? `Chỉ dựa vào nội dung tài liệu sau:\n"""\n${content}\n"""` : `Chủ đề: ${topic}`
].filter(Boolean).join('\n');

const generateQuiz = async ({type,count,topic,content}) => {
    const useCoze = Boolean(process.env.COZE_TOKEN) && !content;
    const questions = [];
    let info;

    // AI đôi khi trả thiếu hoặc sai luật: xin thêm số câu còn thiếu, tối đa 3 lượt
    for(let turn = 0;turn < 3 && questions.length < count;turn++){
        const used = questions.map(item => item.question);
        const prompt = buildPrompt({type,count: count - questions.length,topic,content,used});
        let data;
        try {
            data = parseQuiz(useCoze ? await askCoze(prompt) : await askGemini({message: prompt,schema: SCHEMA}));
        } catch (error) {
            if(questions.length) break; // đã có một phần đề thì vẫn dùng
            throw error;
        }
        info ??= isText(data.subject) ? data : undefined;
        for(const item of Array.isArray(data.questions) ? data.questions : []){
            const isNew = !questions.some(old => old.question === item?.question);
            if(questions.length < count && isNew && isValidQuestion(type,item)){
                questions.push({
                    question: item.question,
                    answers: shuffle(item.answers).map(({text,correct}) => ({text,correct}))
                });
            }
        }
    }

    if(!questions.length) throw new AIError('AI chưa tạo được đề đúng yêu cầu, hãy thử lại');
    return {type,subject: info?.subject || 'Khác',class: info?.class || '',questions};
}


// kiểm tra bài làm trình duyệt gửi lên, trả về null nếu không hợp lệ
const readResult = ({quiz,topic,selected} = {}) => {
    if(!quiz || !Object.hasOwn(RULES,quiz.type) || !Array.isArray(quiz.questions) || !Array.isArray(selected)) return null;
    const {type,questions} = quiz;
    if(!questions.length || questions.length > MAX_QUESTIONS || selected.length !== questions.length) return null;
    if(!questions.every(item => isValidQuestion(type,item))) return null;

    const validChoice = type === 'True or False'
        ? (list) => list.length === 4 && list.every(value => [true,false,null].includes(value))
        : (list) => list.length <= 4 && list.every(value => Number.isInteger(value) && value >= 0 && value < 4);
    if(!selected.every(list => Array.isArray(list) && validChoice(list))) return null;

    return {
        quiz: {
            type,
            subject: String(quiz.subject || 'Khác').slice(0,100),
            class: String(quiz.class || '').slice(0,100),
            questions: questions.map(item => ({
                question: item.question,
                answers: item.answers.map(({text,correct}) => ({text,correct}))
            }))
        },
        topic: String(topic || '').slice(0,300),
        selected,
        correct: questions.filter((item,i) => isCorrect(type,item.answers,selected[i])).length
    };
}


const describeChoice = (type,answers,list) => type === 'True or False'
    ? answers.map((a,i) => `"${a.text}": ${list[i] === null ? 'bỏ trống' : list[i] ? 'Đúng' : 'Sai'}`).join('; ')
    : list.map(i => answers[i].text).join('; ') || 'bỏ trống';

const describeAnswer = (type,answers) => type === 'True or False'
    ? answers.map(a => `"${a.text}": ${a.correct ? 'Đúng' : 'Sai'}`).join('; ')
    : answers.filter(a => a.correct).map(a => a.text).join('; ');

const writeFeedback = ({quiz,selected}) => {
    const {type,questions} = quiz;
    const wrong = questions
        .map((item,i) => ({...item,choice: selected[i]}))
        .filter(item => !isCorrect(type,item.answers,item.choice));

    return askGemini({
        system: 'Bạn là giáo viên thân thiện, xưng "thầy/cô", gọi học sinh là "em". Viết tiếng Việt, ngắn gọn, dưới 300 từ. '
            + 'Dùng tiêu đề "## " và gạch đầu dòng "- ". Không dùng LaTeX hay bảng.',
        message: `Học sinh làm bài ${quiz.subject} ${quiz.class}, đúng ${questions.length - wrong.length}/${questions.length} câu.\n`
            + (wrong.length
                ? 'Viết nhận xét gồm 3 phần: "Nhận xét chung", "Kiến thức cần ôn" (giải thích vì sao đáp án đúng là đúng), "Lời khuyên".\nCác câu sai:\n'
                    + wrong.map((item,i) => `${i + 1}. ${item.question}\nEm chọn: ${describeChoice(type,item.answers,item.choice)}\nĐáp án: ${describeAnswer(type,item.answers)}`).join('\n')
                : 'Em làm đúng hết. Hãy khen ngắn gọn và gợi ý 2-3 nội dung nâng cao nên học tiếp.\nCác câu hỏi:\n'
                    + questions.map(item => `- ${item.question}`).join('\n'))
    });
}

export {RULES,MAX_QUESTIONS,generateQuiz,readResult,writeFeedback,isValidQuestion};
