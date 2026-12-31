// Tài khoản người dùng, lưu trong trình duyệt của họ

const read = (key) => {
    const value = localStorage.getItem(key);
    // "null" là giá trị cũ khi người dùng bấm Cancel
    return value === null || value === "null" ? "" : value;
}

// Hỏi tài khoản nếu chưa có. Trả về null nếu người dùng bỏ qua.
export const getAccount = () => {
    if(!read("username").trim() || !read("password").trim()){
        const username = prompt("Nhập username: ");
        const password = username?.trim() ? prompt("Nhập password: ") : null;
        if(!password?.trim()) return null;
        localStorage.setItem("username",username.trim());
        localStorage.setItem("password",password);
        localStorage.setItem("email",prompt("Nhập email: ") || "");
    }
    return {username: read("username"),password: read("password"),email: read("email")};
}
