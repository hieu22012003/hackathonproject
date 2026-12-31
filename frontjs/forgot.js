import { api } from "./ui.js";

const form = document.getElementById("forgot-form");
const message = document.getElementById("message");
const submit = document.getElementById("submit");

form.addEventListener("submit",async(event) => {
    event.preventDefault();
    submit.disabled = true;
    message.className = "";
    message.textContent = "";
    try {
        await api("/api/forgot",{email: form.email.value});
        message.className = "ok";
        message.textContent = "Nếu email này đã đăng ký, link đặt lại mật khẩu sẽ đến trong ít phút. Nhớ xem cả mục thư rác.";
    } catch (error) {
        message.textContent = error.message;
    }
    submit.disabled = false;
});
