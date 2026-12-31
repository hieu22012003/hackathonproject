// Làm quiz: tạo đề, nộp bài, lưu kết quả, nhận xét. Dùng cho cả trang chủ đề và trang tài liệu
import { api,el,setStatus } from "./ui.js";
import { loadFeedback } from "./feedback.js";
import { renderQuestion,readSelected,isAnswered,showResult } from "./quiz-view.js";
import { isCorrect } from "./scoring.js";

const form = document.getElementById("quiz-form");
const submit = form.querySelector("[type=submit]");
const status = document.getElementById("status");
const area = document.getElementById("quiz-area");

const startQuiz = (quiz,topic) => {
    const boxes = quiz.questions.map((item,i) => renderQuestion(quiz.type,item,i));
    const send = el("button",{type: "button",className: "button"},"Nộp bài");
    const result = el("section",{className: "stack",ariaLive: "polite"});
    const title = el("h2",{tabIndex: -1},[quiz.subject,quiz.class].filter(Boolean).join(" · "));
    area.replaceChildren(title,...boxes,send,result);
    title.focus({preventScroll: true});
    title.scrollIntoView({block: "start"});

    send.addEventListener("click",() => {
        const selected = quiz.questions.map((item,i) => readSelected(boxes[i],quiz.type,item));
        const missing = selected.filter(list => !isAnswered(quiz.type,list)).length;
        if(missing && !confirm(`Còn ${missing} câu chưa trả lời xong. Bạn vẫn muốn nộp bài?`)) return;
        send.remove();
        quiz.questions.forEach((item,i) => showResult(boxes[i],quiz.type,item,selected[i]));
        finish(quiz,topic,selected,result);
    });
}

const finish = async(quiz,topic,selected,result) => {
    const total = quiz.questions.length;
    const wrong = quiz.questions.filter((item,i) => !isCorrect(quiz.type,item.answers,selected[i]));
    const correct = total - wrong.length;

    const saved = el("p",{className: "status"});
    const feedback = el("div",{className: "panel"});
    const actions = el("div",{className: "actions"});
    const panel = el("div",{className: "panel stack"},
        el("p",{className: "score"},`Điểm: ${+(correct / total * 10).toFixed(2)}/10 (đúng ${correct}/${total} câu)`),saved,actions);
    if(wrong.length){
        const retry = el("button",{type: "button",className: "button"},"Làm lại câu sai");
        retry.addEventListener("click",() => startQuiz({...quiz,questions: wrong},topic));
        actions.append(retry);
    }
    actions.append(el("a",{className: "button plain",href: "/history.html"},"Xem lịch sử"));
    result.append(panel);
    panel.scrollIntoView({block: "center"});

    const save = async() => {
        setStatus(saved,"Đang lưu kết quả...","busy");
        let id;
        try {
            ({id} = await api("/api/results",{quiz,topic,selected}));
            setStatus(saved,"Đã lưu vào lịch sử.");
        } catch (error) {
            setStatus(saved,`Chưa lưu được kết quả: ${error.message} `,"error");
            const again = el("button",{type: "button",className: "button plain"},"Lưu lại");
            again.addEventListener("click",save);
            saved.append(again);
            return;
        }
        result.append(feedback);
        loadFeedback(id,feedback);
    }
    save();
}

// getSource trả về {topic} hoặc {topic, content}; ném lỗi nếu chưa nhập đủ
export const setupQuiz = (getSource) => {
    form.addEventListener("submit",async(event) => {
        event.preventDefault();
        submit.disabled = true;
        try {
            setStatus(status,"Đang chuẩn bị...","busy");
            const source = await getSource();
            const count = Number(form.count.value);
            setStatus(status,`AI đang tạo ${count} câu hỏi, có thể mất đến một phút...`,"busy");
            const quiz = await api("/api/quiz",{...source,type: form.type.value,count});
            const made = quiz.questions.length;
            setStatus(status,[
                made < count ? `AI chỉ tạo được ${made}/${count} câu hợp lệ.` : `Đã tạo ${made} câu hỏi.`,
                source.note
            ].filter(Boolean).join(" "));
            startQuiz(quiz,source.topic);
        } catch (error) {
            setStatus(status,error.message,"error");
        }
        submit.disabled = false;
    });
}
