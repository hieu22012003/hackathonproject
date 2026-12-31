import { setupQuiz } from "./quiz-app.js";

setupQuiz(() => {
    const topic = document.getElementById("topic").value.trim();
    if(!topic) throw new Error("Hãy nhập chủ đề");
    return {topic};
});
