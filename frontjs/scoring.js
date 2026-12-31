// Kiểm tra một câu hỏi được trả lời đúng hay sai.
// inputs: các ô input của câu hỏi, theo đúng thứ tự hiển thị
export const isQuestionCorrect = (type,answers,inputs) => {
    if(type === "True or False"){
        // mỗi ý có 2 ô [True, False]; đúng khi mọi ý đều được chọn đúng
        return answers.every((answer,i) =>
            answer.correct ? inputs[i*2].checked : inputs[i*2+1].checked);
    }

    // chọn một / chọn nhiều: các ô được chọn phải trùng khớp với đáp án
    return answers.every((answer,i) => inputs[i].checked === Boolean(answer.correct));
}
