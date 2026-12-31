import { api,setStatus } from "./ui.js";

const form = document.getElementById("password-form");
const status = document.getElementById("status");
const submit = form.querySelector("[type=submit]");

form.addEventListener("submit",async(event) => {
    event.preventDefault();
    if(form.newPassword.value !== form.confirm.value) return setStatus(status,"Hai mật khẩu mới không giống nhau","error");
    submit.disabled = true;
    try {
        await api("/api/password",{password: form.password.value,newPassword: form.newPassword.value});
        form.reset();
        setStatus(status,"Đã đổi mật khẩu.");
    } catch (error) {
        setStatus(status,error.message,"error");
    }
    submit.disabled = false;
});
