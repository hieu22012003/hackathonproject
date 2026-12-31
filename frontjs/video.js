import { api,el,setStatus,renderText } from "./ui.js";

const form = document.getElementById("video-form");
const status = document.getElementById("status");
const result = document.getElementById("result");
const submit = form.querySelector("[type=submit]");

form.addEventListener("submit",async(event) => {
    event.preventDefault();
    submit.disabled = true;
    result.replaceChildren();
    setStatus(status,"AI đang xem video, video dài có thể mất một đến hai phút...","busy");
    try {
        const {id,text} = await api("/api/video",{url: form.url.value});
        const summary = el("div",{className: "panel"});
        renderText(summary,text);
        // khung nhúng của YouTube có nơi chỉ hiện màu đen, nên dùng ảnh bìa và mở video ở tab mới
        result.append(el("a",{className: "video-link",href: `https://www.youtube.com/watch?v=${id}`,target: "_blank",rel: "noopener"},
            el("img",{src: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,alt: ""}),
            el("span",{className: "button"},"▶ Xem trên YouTube")),summary);
        setStatus(status);
    } catch (error) {
        setStatus(status,error.message,"error");
    }
    submit.disabled = false;
});
