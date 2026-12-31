// Hiển thị câu hỏi, dùng cho trang làm bài và trang xem lại
import { el } from "./ui.js";
import { isCorrect } from "./scoring.js";

const TRUE_FALSE = "True or False";

// tạo một câu hỏi. selected chỉ có khi xem lại bài đã nộp
export const renderQuestion = (type,item,index,selected) => {
    const box = el("fieldset",{className: "question"},el("legend",{},`Câu ${index + 1}: ${item.question}`));

    item.answers.forEach((answer,i) => {
        const text = el("span",{className: "text"},answer.text);
        if(type === TRUE_FALSE){
            box.classList.add("true-false");
            const choice = (value,label) => el("label",{className: "choice"},
                el("input",{type: "radio",name: `q${index}-${i}`,value,ariaLabel: `${label}: ${answer.text}`,
                    checked: selected?.[i] === (value === "true")}),label);
            box.append(el("div",{className: "answer"},text,choice("true","Đúng"),choice("false","Sai")));
        }else{
            box.append(el("label",{className: "answer"},
                el("input",{type: type === "Multiple Choice" ? "radio" : "checkbox",name: `q${index}`,value: i,
                    checked: Boolean(selected?.includes(i))}),text));
        }
    });

    if(selected) showResult(box,type,item,selected);
    return box;
}

// đọc lựa chọn của học sinh, theo cấu trúc mô tả trong scoring.js
export const readSelected = (box,type,item) => type === TRUE_FALSE
    ? item.answers.map((_,i) => {
        const value = box.querySelectorAll(".answer")[i].querySelector("input:checked")?.value;
        return value === undefined ? null : value === "true";
    })
    : [...box.querySelectorAll("input:checked")].map(input => Number(input.value));

export const isAnswered = (type,selected) => type === TRUE_FALSE
    ? !selected.includes(null) : selected.length > 0;

// khoá câu hỏi và đánh dấu đáp án
export const showResult = (box,type,item,selected) => {
    const right = isCorrect(type,item.answers,selected);
    box.disabled = true;
    box.classList.add("done",right ? "right" : "wrong");

    box.querySelectorAll(".answer").forEach((row,i) => {
        const {correct} = item.answers[i];
        const mark = (kind,label) => {
            row.classList.add(kind);
            row.append(el("span",{className: "mark"},label));
        }
        if(type === TRUE_FALSE){
            mark(selected[i] === correct ? "right" : "wrong",`Đáp án: ${correct ? "Đúng" : "Sai"}`);
        }else if(selected.includes(i)){
            mark(correct ? "right" : "wrong",correct ? "✓ Bạn chọn đúng" : "✗ Bạn chọn sai");
        }else if(correct){
            mark("right","Đáp án đúng");
        }
    });

    const skipped = !isAnswered(type,selected);
    box.append(el("p",{className: `verdict ${right ? "right" : "wrong"}`},
        right ? "Chính xác" : skipped ? "Chưa trả lời đủ" : "Chưa chính xác"));
}
