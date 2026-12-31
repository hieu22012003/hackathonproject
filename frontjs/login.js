const form = document.getElementById("account-form");
const title = document.getElementById("title");
const emailField = document.getElementById("email-field");
const confirmField = document.getElementById("confirm-field");
const hint = document.getElementById("password-hint");
const message = document.getElementById("message");
const submit = document.getElementById("submit");
const switchText = document.getElementById("switch-text");
const switchButton = document.getElementById("switch");

let registering = new URLSearchParams(window.location.search).has("register");

// chỉ quay lại trang trong cùng website
const nextPage = () => {
    const next = new URLSearchParams(window.location.search).get("next") || "/quiz.html";
    if(!URL.canParse(next,window.location.origin)) return "/quiz.html";
    const url = new URL(next,window.location.origin);
    return url.origin === window.location.origin ? url.pathname + url.search : "/quiz.html";
}

const render = () => {
    const label = registering ? "Đăng ký" : "Đăng nhập";
    title.textContent = label;
    submit.textContent = label;
    document.title = label + " | GAE";
    [emailField,confirmField].forEach(field => {
        field.hidden = !registering;
        field.querySelector("input").disabled = !registering;
    });
    hint.hidden = !registering;
    form.password.autocomplete = registering ? "new-password" : "current-password";
    form.password.minLength = registering ? 8 : 0;
    switchText.textContent = registering ? "Đã có tài khoản?" : "Chưa có tài khoản?";
    switchButton.textContent = registering ? "Đăng nhập" : "Đăng ký";
    message.textContent = "";
}

switchButton.addEventListener("click",() => {
    registering = !registering;
    render();
    form.username.focus();
});

form.addEventListener("submit",async(event) => {
    event.preventDefault();
    message.textContent = "";
    if(registering && form.password.value !== form.confirm.value){
        message.textContent = "Hai mật khẩu không giống nhau";
        form.confirm.focus();
        return;
    }

    submit.disabled = true;
    try {
        const res = await fetch(registering ? "/api/register" : "/api/login",{
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({
                username: form.username.value,
                password: form.password.value,
                email: form.email.value
            })
        });
        if(res.ok){
            window.location.href = nextPage();
            return;
        }
        const data = await res.json().catch(() => ({}));
        message.textContent = data.error || "Có lỗi xảy ra, hãy thử lại";
    } catch {
        message.textContent = "Không kết nối được tới server";
    }
    submit.disabled = false;
});

render();
