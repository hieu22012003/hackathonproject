// Các hàm dùng chung cho mọi trang

// gọi API của server, tự chuyển sang trang đăng nhập khi hết phiên
export const api = async(url,body,method = "POST") => {
    let res;
    try {
        res = await fetch(url,body === undefined ? {} : {
            method,
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify(body)
        });
    } catch {
        throw new Error("Không kết nối được tới server");
    }
    if(res.status === 401){
        const here = window.location.pathname + window.location.search;
        window.location.href = "/login.html?next=" + encodeURIComponent(here);
    }
    const data = await res.json().catch(() => ({}));
    if(!res.ok) throw new Error(data.error || `Lỗi server ${res.status}`);
    return data;
}

// tạo phần tử, nội dung luôn được chèn dạng chữ nên không chạy được mã lạ
export const el = (tag,props = {},...children) => {
    const node = Object.assign(document.createElement(tag),props);
    node.append(...children.filter(child => child !== null && child !== undefined));
    return node;
}

export const setStatus = (node,message = "",kind = "") => {
    node.className = `status ${kind}`;
    node.textContent = message;
}

// **đậm**, *nghiêng*, `mã`
const inline = (text) => text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^\s*](?:[^*]*[^\s*])?\*)/).filter(Boolean).map(part => {
    if(/^\*\*[^*]+\*\*$/.test(part)) return el("strong",{},part.slice(2,-2));
    if(/^`[^`]+`$/.test(part)) return el("code",{},part.slice(1,-1));
    if(/^\*[^*]+\*$/.test(part)) return el("em",{},part.slice(1,-1));
    return part;
});

// hiện văn bản AI viết: tiêu đề, danh sách, khối mã và đoạn văn
export const renderText = (node,text) => {
    node.classList.add("prose");
    node.replaceChildren();
    let list = null;
    let code = null;
    for(const line of text.split("\n")){
        if(/^\s*```/.test(line)){
            code = code ? null : el("pre");
            if(code) node.append(code);
            list = null;
            continue;
        }
        if(code){
            code.append(line + "\n");
            continue;
        }
        const heading = line.match(/^\s*#{1,6}\s+(.*)/);
        const item = line.match(/^\s*(?:[-*•]|(\d+)[.)])\s+(.*)/);
        if(item){
            const tag = item[1] ? "OL" : "UL";
            if(list?.tagName !== tag){
                list = el(tag);
                if(item[1]) list.start = Number(item[1]);
                node.append(list);
            }
            list.append(el("li",{},...inline(item[2])));
        }else if(line.trim()){
            list = null;
            node.append(heading ? el("h3",{},...inline(heading[1])) : el("p",{},...inline(line.trim())));
        }
    }
}
