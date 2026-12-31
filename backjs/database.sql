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
    "True_False" text,
    "CreatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX people_username_unique ON gen_ai_edu.people(lower("Username"));

CREATE TABLE gen_ai_edu.sessions(
    "TokenHash" text PRIMARY KEY,
    "PersonId" int NOT NULL REFERENCES gen_ai_edu.people("PersonId") ON DELETE CASCADE,
    "ExpiresAt" timestamptz NOT NULL
);

CREATE INDEX ON gen_ai_edu.sessions("PersonId");
CREATE INDEX ON gen_ai_edu.sessions("ExpiresAt");
CREATE INDEX ON gen_ai_edu."userData"("PersonId");

CREATE TABLE gen_ai_edu.events(
    "EventId" int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "PersonId" int NOT NULL REFERENCES gen_ai_edu.people("PersonId") ON DELETE CASCADE,
    "Title" text NOT NULL,
    "Day" date NOT NULL,
    "StartTime" time NOT NULL,
    "EndTime" time NOT NULL,
    "Weekly" boolean NOT NULL DEFAULT false
);

CREATE TABLE gen_ai_edu.password_resets(
    "TokenHash" text PRIMARY KEY,
    "PersonId" int NOT NULL REFERENCES gen_ai_edu.people("PersonId") ON DELETE CASCADE,
    "ExpiresAt" timestamptz NOT NULL
);

CREATE INDEX ON gen_ai_edu.events("PersonId");
CREATE INDEX ON gen_ai_edu.password_resets("PersonId");

-- Tài khoản riêng cho app, chỉ có quyền trong schema này (thay mật khẩu trước khi chạy)
CREATE ROLE gen_ai_edu_app LOGIN NOINHERIT CONNECTION LIMIT 10 PASSWORD 'THAY_MAT_KHAU';
GRANT USAGE ON SCHEMA gen_ai_edu TO gen_ai_edu_app;
GRANT SELECT, INSERT ON ALL TABLES IN SCHEMA gen_ai_edu TO gen_ai_edu_app;
GRANT DELETE ON gen_ai_edu.sessions, gen_ai_edu.events, gen_ai_edu.password_resets TO gen_ai_edu_app;
GRANT UPDATE ("AI_Res") ON gen_ai_edu."userData" TO gen_ai_edu_app;
GRANT UPDATE ("Pass") ON gen_ai_edu.people TO gen_ai_edu_app;
