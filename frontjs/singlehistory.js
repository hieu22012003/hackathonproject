import { api,el,setStatus } from "./ui.js";
import { renderQuestion } from "./quiz-view.js";
import { showFeedback } from "./feedback.js";

const status = document.getElementById("status");
const id = window.location.pathname.split("/").pop();

try {
    setStatus(status,"Đang tải...","busy");
    const item = await api(`/api/results/${id}`);
    setStatus(status);
    document.getElementById("title").textContent = item.topic || "Bài đã làm";
    document.getElementById("info").textContent = [item.subject,item.class,
        new Date(item.date).toLocaleString("vi-VN",{dateStyle: "short",timeStyle: "short"})].filter(Boolean).join(" · ");
    const feedback = el("div",{className: "panel"});
    document.getElementById("result").append(
        el("p",{className: "panel score"},
            `Điểm: ${+(item.correct / item.total * 10).toFixed(2)}/10 (đúng ${item.correct}/${item.total} câu)`),
        feedback,
        ...item.questions.map((question,i) => renderQuestion(item.type,question,i,item.selected[i])));
    showFeedback(id,feedback,item.feedback);
} catch (error) {
    setStatus(status,error.message,"error");
}
