// Nhận xét của AI cho một bài đã lưu
import { api,el,setStatus,renderText } from "./ui.js";

const title = () => el("h2",{},"Nhận xét của AI");

export const loadFeedback = async(id,node) => {
    const message = el("p");
    const text = el("div");
    node.replaceChildren(title(),message,text);
    setStatus(message,"AI đang viết nhận xét...","busy");
    try {
        renderText(text,(await api(`/api/results/${id}/feedback`,{})).text);
        message.remove();
    } catch (error) {
        setStatus(message,`${error.message} `,"error");
        const again = el("button",{type: "button",className: "button plain"},"Thử lại");
        again.addEventListener("click",() => loadFeedback(id,node));
        message.append(again);
    }
}

// hiện nhận xét đã lưu, hoặc nút xin nhận xét nếu chưa có
export const showFeedback = (id,node,saved) => {
    if(saved){
        const text = el("div");
        renderText(text,saved);
        node.replaceChildren(title(),text);
        return;
    }
    const ask = el("button",{type: "button",className: "button plain"},"Xin nhận xét của AI");
    ask.addEventListener("click",() => loadFeedback(id,node));
    node.replaceChildren(ask);
}
