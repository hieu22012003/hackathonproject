import { api,el,setStatus } from "./ui.js";

const form = document.getElementById("event-form");
const status = document.getElementById("status");
const days = document.getElementById("days");
const submit = form.querySelector("[type=submit]");
const DAY_NAMES = ["Thứ Hai","Thứ Ba","Thứ Tư","Thứ Năm","Thứ Sáu","Thứ Bảy","Chủ Nhật"];

// ngày dạng YYYY-MM-DD theo giờ của máy
const toKey = (date) => [date.getFullYear(),date.getMonth() + 1,date.getDate()]
    .map(part => String(part).padStart(2,"0")).join("-");
const addDays = (date,count) => new Date(date.getFullYear(),date.getMonth(),date.getDate() + count);
const mondayOf = (date) => addDays(date,-((date.getDay() + 6) % 7));
const short = (date) => `${date.getDate()}/${date.getMonth() + 1}`;
const weekday = (key) => new Date(`${key}T00:00`).getDay();

let events = [];
let monday = mondayOf(new Date());

const remove = async(event) => {
    const question = event.weekly ? `Xoá "${event.title}" khỏi tất cả các tuần?` : `Xoá "${event.title}"?`;
    if(!confirm(question)) return;
    try {
        await api(`/api/events/${event.id}`,{},"DELETE");
        events = events.filter(item => item !== event);
        setStatus(status);
        render();
    } catch (error) {
        setStatus(status,error.message,"error");
    }
}

const renderEvent = (event) => {
    const button = el("button",{type: "button",className: "button plain",ariaLabel: `Xoá ${event.title}`},"Xoá");
    button.addEventListener("click",() => remove(event));
    return el("div",{className: "event"},
        el("b",{},`${event.start}–${event.end}`),
        el("span",{className: "text"},event.title),
        event.weekly ? el("span",{className: "hint"},"Hằng tuần") : null,
        button);
}

const render = () => {
    const sunday = addDays(monday,6);
    document.getElementById("week").textContent = `${short(monday)} – ${short(sunday)}/${sunday.getFullYear()}`;
    const today = toKey(new Date());
    days.replaceChildren(...DAY_NAMES.map((name,i) => {
        const date = addDays(monday,i);
        const key = toKey(date);
        // buổi hằng tuần hiện từ ngày bắt đầu trở đi
        const list = events.filter(event => event.day === key ||
            (event.weekly && event.day < key && weekday(event.day) === date.getDay()));
        return el("section",{className: `day ${key === today ? "today" : ""}`},
            el("h3",{},`${name} ${short(date)}`),
            el("div",{className: "stack"},...(list.length ? list.map(renderEvent) : [el("p",{className: "hint"},"Trống")])));
    }));
}

const move = (date) => {
    monday = mondayOf(date);
    render();
}
document.getElementById("previous").addEventListener("click",() => move(addDays(monday,-7)));
document.getElementById("next").addEventListener("click",() => move(addDays(monday,7)));
document.getElementById("today").addEventListener("click",() => move(new Date()));

form.addEventListener("submit",async(submitEvent) => {
    submitEvent.preventDefault();
    const event = {
        title: form.elements.title.value.trim(),
        day: form.day.value,
        start: form.start.value,
        end: form.end.value,
        weekly: form.weekly.checked
    };
    submit.disabled = true;
    try {
        const {id} = await api("/api/events",event);
        events = [...events,{...event,id}].sort((a,b) => a.start.localeCompare(b.start));
        form.elements.title.value = "";
        setStatus(status,`Đã thêm "${event.title}".`);
        move(new Date(`${event.day}T00:00`));
    } catch (error) {
        setStatus(status,error.message,"error");
    }
    submit.disabled = false;
    status.scrollIntoView({block: "nearest"});
});

form.day.value = toKey(new Date());
try {
    events = await api("/api/events");
} catch (error) {
    setStatus(status,error.message,"error");
}
render();
