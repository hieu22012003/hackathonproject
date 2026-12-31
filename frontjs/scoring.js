// Chấm một câu hỏi, dùng chung cho trình duyệt và server.
// selected: chọn một / chọn nhiều là danh sách vị trí đã chọn, ví dụ [2];
//           đúng sai là lựa chọn cho từng ý, ví dụ [true,false,null,true] (null là bỏ trống)
export const isCorrect = (type,answers,selected) => type === "True or False"
    ? answers.every((answer,i) => selected[i] === answer.correct)
    : answers.every((answer,i) => selected.includes(i) === answer.correct);
