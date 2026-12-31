import fs from 'fs';
import pg from 'pg';
import dotenv from 'dotenv'
dotenv.config({path: "./backjs/.env"});


// Supabase (PostgreSQL), kiểm tra chứng chỉ bằng CA công khai của Supabase
const conn = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: {ca: fs.readFileSync(new URL('./supabase-ca.crt',import.meta.url),'utf8')},
    max: 5,
    connectionTimeoutMillis: 10000
})

// kết nối rảnh bị ngắt: pool tự mở lại, không để server dừng
conn.on('error',(error) => console.error('Database error:',error.message));

const query = async(sql,params) => {
    if(!process.env.DATABASE_URL) throw new Error('Thiếu DATABASE_URL trong backjs/.env');
    return (await conn.query(sql,params)).rows;
}

// PostgreSQL không lưu được ký tự NUL, có thể gặp trong nội dung PDF
const cleanText = (value) => typeof value === 'string' ? value.replaceAll('\0','') : value;


// create user
const createUser = async(username,password,email) => {
    await query(`INSERT INTO gen_ai_edu.people("Username","Pass","Email")
        VALUES($1,$2,$3)`,[username,password,email]);
}

// find id user
const findUser = async(username,password) => {
    const res = await query(`SELECT "PersonId" FROM gen_ai_edu.people
        WHERE "Username" = $1 AND "Pass" = $2 ORDER BY "PersonId"`,[username,password])
    if(res.length === 0) return -1;
    return res[0].PersonId; 
}

// find user data
const findUserData = async(id) => query(`SELECT * FROM gen_ai_edu."userData"
    WHERE "PersonId" = $1 ORDER BY "DataId"`,[id]);

// add new data
const addNewData = async(PersonId,User_Data,Score,Number_Of_Question,Correct_Questions,User_Question,AI_res,trueFalse) => {
    await query(`INSERT INTO gen_ai_edu."userData"
        ("PersonId","User_Data","Score","Number_Of_Question","Correct_Questions","User_Question","AI_Res","True_False")
        VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,
        [PersonId,User_Data,Math.round(Score),Number_Of_Question,Correct_Questions,User_Question,AI_res,trueFalse].map(cleanText));
}

// find data via id
const findDataId = async(id) => query(`SELECT * FROM gen_ai_edu."userData"
    WHERE "DataId" = $1`,[id]);


/// find Column this one just for backend and server
const findColumnPerson = async(column) => query(`SELECT ${pg.escapeIdentifier(column)} FROM gen_ai_edu.people`);


export {findUser,findUserData,addNewData,createUser,findDataId,findColumnPerson};
