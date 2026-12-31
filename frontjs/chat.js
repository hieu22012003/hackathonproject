import { api,el,setStatus,renderText } from "./ui.js";

const form = document.getElementById("chat-form");
const messages = document.getElementById("messages");
const status = document.getElementById("status");
const send = form.querySelector("[type=submit]");
let history = [];

const show = (role,text) => {
    const node = el("div",{className: `message ${role}`});
    if(role === "model") renderText(node,text);
    else node.textContent = text;
    messages.append(node);
    node.scrollIntoView({block: "nearest"});
    return node;
}

form.addEventListener("submit",async(event) => {
    event.preventDefault();
    const message = form.message.value.trim();
    if(!message || send.disabled) return;
    send.disabled = true;
    const bubble = show("user",message);
    form.message.value = "";
    setStatus(status,"AI đang trả lời...","busy");
    try {
        const {text} = await api("/api/chat",{message,history});
        history.push({role: "user",text: message},{role: "model",text});
        history = history.slice(-20);
        setStatus(status);
        show("model",text);
    } catch (error) {
        // trả câu hỏi về ô nhập để gửi lại
        bubble.remove();
        form.message.value ||= message;
        setStatus(status,error.message,"error");
    }
    send.disabled = false;
    form.message.focus();
});

form.message.addEventListener("keydown",(event) => {
    if(event.key === "Enter" && !event.shiftKey && !event.isComposing){
        event.preventDefault();
        form.requestSubmit();
    }
});

document.getElementById("new-chat").addEventListener("click",() => {
    if(send.disabled) return;
    history = [];
    messages.replaceChildren();
    setStatus(status);
    form.message.focus();
});
