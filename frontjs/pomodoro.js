// Đồng hồ Pomodoro, dùng cho Study room và đồng hồ nhỏ ở trang quiz
const KEY = "pomodoro-minutes";
const LABELS = {focus: "Tập trung",short: "Nghỉ ngắn",long: "Nghỉ dài"};
const DEFAULTS = {focus: 25,short: 5,long: 15};

const readMinutes = () => {
    try {
        const saved = JSON.parse(localStorage.getItem(KEY)) || {};
        return Object.fromEntries(Object.entries(DEFAULTS).map(([mode,value]) =>
            [mode,saved[mode] >= 1 && saved[mode] <= 180 ? saved[mode] : value]));
    } catch {
        return {...DEFAULTS};
    }
}

const display = document.getElementById("timer");
const startButton = document.getElementById("timer-start");
const modeButtons = document.querySelectorAll("[data-mode]");
const note = document.getElementById("timer-note");
const pageTitle = document.title;

let minutes = readMinutes();
let mode = "focus";
let left = minutes.focus * 60; // số giây còn lại
let endAt = null;              // thời điểm kết thúc khi đang chạy
let ticking = null;
let sessions = 0;
let audio = null;

const render = () => {
    const time = `${String(Math.floor(left / 60)).padStart(2,"0")}:${String(left % 60).padStart(2,"0")}`;
    display.textContent = time;
    startButton.textContent = endAt ? "Tạm dừng" : "Bắt đầu";
    modeButtons.forEach(button => button.setAttribute("aria-pressed",button.dataset.mode === mode));
    document.title = endAt ? `${time} · ${LABELS[mode]}` : pageTitle;
}

const beep = () => {
    if(!audio) return;
    const sound = audio.createOscillator();
    const volume = audio.createGain();
    volume.gain.value = 0.15;
    sound.connect(volume).connect(audio.destination);
    sound.start();
    sound.stop(audio.currentTime + 0.6);
}

const pause = () => {
    clearInterval(ticking);
    endAt = null;
}

const setMode = (next) => {
    pause();
    mode = next;
    left = minutes[mode] * 60;
    render();
}

const start = () => {
    endAt = Date.now() + left * 1000;
    ticking = setInterval(tick,250);
    render();
}

// tính theo giờ thật nên vẫn đúng khi tab bị ẩn
const tick = () => {
    left = Math.max(0,Math.ceil((endAt - Date.now()) / 1000));
    if(left > 0) return render();
    const finished = mode;
    if(finished === "focus") sessions++;
    beep();
    setMode(finished !== "focus" ? "focus" : sessions % 4 === 0 ? "long" : "short");
    note.textContent = `Hết giờ ${LABELS[finished].toLowerCase()}, chuyển sang ${LABELS[mode].toLowerCase()}.`;
    start();
}

startButton.addEventListener("click",() => {
    audio ??= new AudioContext(); // trình duyệt chỉ cho phát tiếng sau khi người dùng bấm
    note.textContent = "";
    if(endAt){
        pause();
        render();
    }else start();
});
document.getElementById("timer-reset").addEventListener("click",() => setMode(mode));
modeButtons.forEach(button => button.addEventListener("click",() => setMode(button.dataset.mode)));


// đồng hồ nhỏ: ẩn hoặc hiện
const toggle = document.getElementById("timer-toggle");
toggle?.addEventListener("click",() => {
    const widget = document.getElementById("timer-widget");
    widget.hidden = !widget.hidden;
    toggle.setAttribute("aria-expanded",!widget.hidden);
});


// Study room: chỉnh thời gian, hình nền, toàn màn hình
const settings = document.getElementById("timer-settings");
if(settings){
    Object.keys(DEFAULTS).forEach(name => { settings[name].value = minutes[name]; });
    settings.addEventListener("submit",(event) => {
        event.preventDefault();
        minutes = Object.fromEntries(Object.keys(DEFAULTS).map(name => [name,Number(settings[name].value)]));
        localStorage.setItem(KEY,JSON.stringify(minutes));
        setMode(mode);
        note.textContent = "Đã lưu thời gian mới.";
    });

    const room = document.getElementById("study");
    const video = room.querySelector("video");
    let fileUrl;
    document.getElementById("background").addEventListener("change",(event) => {
        const [file] = event.target.files;
        if(!file) return;
        URL.revokeObjectURL(fileUrl);
        fileUrl = URL.createObjectURL(file);
        const isVideo = file.type.startsWith("video/");
        video.hidden = !isVideo;
        if(isVideo) video.src = fileUrl;
        else video.removeAttribute("src");
        room.style.backgroundImage = isVideo ? "" : `url("${fileUrl}")`;
    });

    document.getElementById("fullscreen").addEventListener("click",() => {
        if(document.fullscreenElement) document.exitFullscreen();
        else room.requestFullscreen().catch(() => { note.textContent = "Trình duyệt không cho mở toàn màn hình."; });
    });
}

render();
