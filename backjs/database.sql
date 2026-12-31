-- PostgreSQL (Supabase). Dùng schema riêng, không mở qua Data API.
CREATE SCHEMA gen_ai_edu;

CREATE TABLE gen_ai_edu.people(
    "PersonId" int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "Username" text NOT NULL,
    "Pass" text NOT NULL,
    "Email" text NOT NULL
);

CREATE TABLE gen_ai_edu."userData"(
    "DataId" int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "PersonId" int REFERENCES gen_ai_edu.people("PersonId"),
    "User_Data" text,
    "Score" int,
    "Number_Of_Question" int,
    "Correct_Questions" int,
    "User_Question" text,
    "AI_Res" text,
    "True_False" text
);

CREATE INDEX ON gen_ai_edu."userData"("PersonId");

-- Tài khoản riêng cho app, chỉ có quyền trong schema này (thay mật khẩu trước khi chạy)
CREATE ROLE gen_ai_edu_app LOGIN NOINHERIT CONNECTION LIMIT 10 PASSWORD 'THAY_MAT_KHAU';
GRANT USAGE ON SCHEMA gen_ai_edu TO gen_ai_edu_app;
GRANT SELECT, INSERT ON ALL TABLES IN SCHEMA gen_ai_edu TO gen_ai_edu_app;
