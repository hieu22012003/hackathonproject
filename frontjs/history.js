import { api,el,setStatus } from "./ui.js";

const status = document.getElementById("status");
const list = document.getElementById("results");
const TYPES = {"Multiple Choice": "Chọn một","Multiple Response": "Chọn nhiều","True or False": "Đúng sai"};
const points = (item) => +(item.correct / item.total * 10).toFixed(2);

const stat = (label,value) => el("div",{className: "panel"},el("b",{},value),label);

try {
    setStatus(status,"Đang tải...","busy");
    const results = await api("/api/results");
    setStatus(status);
    if(results.length){
        const average = results.reduce((sum,item) => sum + points(item),0) / results.length;
        document.getElementById("stats").append(
            stat("Bài đã làm",results.length),
            stat("Điểm trung bình",average.toFixed(1)),
            stat("Điểm cao nhất",Math.max(...results.map(points))));
        list.append(...results.map(item => el("a",{className: "result-row",href: `/history.html/${item.id}`},
            el("span",{className: "text"},
                el("b",{},item.topic || "Không có tên"),
                el("span",{className: "hint"},[item.subject,item.class,TYPES[item.type],
                    new Date(item.date).toLocaleString("vi-VN",{dateStyle: "short",timeStyle: "short"})].filter(Boolean).join(" · "))),
            el("span",{className: "points"},
                el("b",{},`${points(item)}/10`),
                el("span",{className: "hint"},` ${item.correct}/${item.total} câu`)))));
    }else{
        list.append(el("div",{className: "panel stack"},
            el("p",{},"Bạn chưa làm bài quiz nào."),
            el("a",{className: "button",href: "/quiz.html"},"Làm bài đầu tiên")));
    }
} catch (error) {
    setStatus(status,error.message,"error");
}
