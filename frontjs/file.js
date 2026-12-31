// Tạo quiz từ tài liệu PDF hoặc Word. File chỉ được đọc trong trình duyệt, server nhận phần chữ
import { setupQuiz } from "./quiz-app.js";

const MAX_CHARS = 200000;

const readPdf = async(file) => {
    const pdf = await pdfjsLib.getDocument({data: await file.arrayBuffer(),isEvalSupported: false}).promise;
    let text = "";
    for(let i = 1;i <= pdf.numPages && text.length < MAX_CHARS;i++){
        const {items} = await (await pdf.getPage(i)).getTextContent();
        text += items.map(item => item.str + (item.hasEOL ? "\n" : "")).join("") + "\n";
    }
    return text;
}

const readWord = async(file) => (await mammoth.extractRawText({arrayBuffer: await file.arrayBuffer()})).value;

const readFile = async(file) => {
    const name = file.name.toLowerCase();
    const read = name.endsWith(".pdf") ? readPdf : name.endsWith(".docx") ? readWord : null;
    if(!read) throw new Error("Chỉ đọc được file .pdf và .docx");
    try {
        return (await read(file)).trim();
    } catch (error) {
        console.error(error);
        throw new Error("Không đọc được file này, file có thể bị hỏng hoặc có mật khẩu");
    }
}

setupQuiz(async() => {
    const [file] = document.getElementById("file").files;
    if(!file) throw new Error("Hãy chọn file PDF hoặc Word");
    const content = await readFile(file);
    if(content.length < 50) throw new Error("File gần như không có chữ. File scan hoặc ảnh chụp chưa dùng được");
    return {
        topic: file.name,
        content: content.slice(0,MAX_CHARS),
        note: content.length >= MAX_CHARS ? "Tài liệu rất dài nên chỉ dùng phần đầu." : ""
    };
});
