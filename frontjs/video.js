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
        result.append(el("iframe",{className: "video-frame",title: "Video YouTube",allowFullscreen: true,
            src: `https://www.youtube-nocookie.com/embed/${id}`}),summary);
        setStatus(status);
    } catch (error) {
        setStatus(status,error.message,"error");
    }
    submit.disabled = false;
});
