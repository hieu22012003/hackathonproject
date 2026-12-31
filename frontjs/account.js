// Menu chung và trạng thái đăng nhập của mọi trang

// bản cũ từng lưu mật khẩu trong trình duyệt, xoá đi
["username","password","email","check"].forEach(key => localStorage.removeItem(key));

const PAGES = [
    ["/index.html","Trang chủ"],
    ["/quiz.html","Quiz"],
    ["/API_Converstation.html","Hỏi đáp AI"],
    ["/video.html","Tóm tắt video"],
    ["/pomodoro.html","Study room"],
    ["/calendar.html","Lịch học"]
];

const addItem = (menu,label,href,onClick) => {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.textContent = label;
    a.href = href;
    const here = window.location.pathname;
    if(here === href || (href === "/quiz.html" && here === "/File_Upload.html")) a.setAttribute("aria-current","page");
    if(onClick) a.addEventListener("click",onClick);
    li.append(a);
    menu.insertBefore(li,menu.querySelector(".cancel-btn"));
    return li;
}

// trang chủ có menu riêng, các trang khác dùng <header class="site-header">
const header = document.querySelector(".site-header");
if(header){
    header.innerHTML = `<a href="/index.html"><img src="/images/hs.png" alt="Gen AI Edu" width="113" height="60"></a>
        <button type="button" class="button plain menu-toggle" aria-expanded="false" aria-controls="menu">Menu</button>
        <ul class="menu" id="menu"></ul>`;
    const toggle = header.querySelector(".menu-toggle");
    toggle.addEventListener("click",() => {
        toggle.setAttribute("aria-expanded",header.querySelector(".menu").classList.toggle("open"));
    });
}
const menu = document.querySelector("ul.menu");
PAGES.forEach(([href,label]) => addItem(menu,label,href));

const logout = async(event) => {
    event.preventDefault();
    const res = await fetch("/api/logout",{method: "POST"}).catch(() => null);
    if(res?.ok) window.location.href = "/index.html";
    else alert("Chưa đăng xuất được, hãy thử lại.");
}

const showAccount = async() => {
    const res = await fetch("/api/me").catch(() => null);
    if(!res?.ok) return;
    const {username} = await res.json();
    if(username){
        addItem(menu,"Lịch sử","/history.html").className = "account-first";
        addItem(menu,username,"/account.html");
        addItem(menu,"Đăng xuất","#",logout);
    }else{
        addItem(menu,"Đăng nhập","/login.html").className = "account-first";
    }
}

showAccount();
