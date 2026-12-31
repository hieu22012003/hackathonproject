# Gen AI Edu

Web hỗ trợ học tập cho học sinh (FPT Hackathon 2024): tạo quiz bằng AI từ chủ đề hoặc file PDF/Word, chấm điểm và nhận xét, xem lại lịch sử, hỏi đáp, tóm tắt video YouTube, đồng hồ Pomodoro và lịch học riêng của từng người.

## Chạy trên máy

Cần Node.js 22 trở lên.

1. `npm install`
2. Chép `backjs/.env.example` thành `backjs/.env` rồi điền `DATABASE_URL` và `GEMINI_API_KEY`. Không đưa file `.env` lên GitHub.
3. Nếu dùng database mới, chạy `backjs/database.sql` trên Supabase (đổi mật khẩu trong file trước khi chạy).
4. `npm start` rồi mở http://localhost:5500

Chạy kiểm tra tự động: `npm test`

## Khi đưa lên mạng

Đặt `NODE_ENV=production` và dùng HTTPS, nếu không sẽ không đăng nhập được. Cổng lấy từ biến `PORT`.

## Cấu trúc

- `app.js`: server và các đường dẫn API
- `backjs/`: database, đăng nhập, gọi AI, tạo và chấm đề
- `public/`, `frontjs/`, `css/`: các trang web

## Bật "Quên mật khẩu"

Điền `EMAIL_USER` (địa chỉ Gmail) và `APP_PASS` (mật khẩu ứng dụng, tạo tại https://myaccount.google.com/apppasswords) trong `backjs/.env`, rồi khởi động lại app. `APP_URL` là địa chỉ web dùng trong link gửi qua email.
