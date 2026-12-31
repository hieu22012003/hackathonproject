import { api } from "./ui.js";

const form = document.getElementById("reset-form");
const message = document.getElementById("message");
const submit = document.getElementById("submit");

// mã nằm sau dấu # nên không bị ghi vào log server; xoá khỏi thanh địa chỉ sau khi đọc
const token = window.location.hash.slice(1);
history.replaceState(null,"",window.location.pathname);

form.addEventListener("submit",async(event) => {
    event.preventDefault();
    message.className = "";
    message.textContent = "";
    if(form.password.value !== form.confirm.value){
        message.textContent = "Hai mật khẩu không giống nhau";
        return;
    }
    submit.disabled = true;
    try {
        await api("/api/reset",{token,password: form.password.value});
        form.reset();
        message.className = "ok";
        message.textContent = "Đã đặt mật khẩu mới, bạn có thể đăng nhập.";
    } catch (error) {
        message.textContent = error.message;
        submit.disabled = false;
    }
});
