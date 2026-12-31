import fs from 'fs';
import { randomBytes, scrypt, timingSafeEqual } from 'crypto';
import { promisify } from 'util';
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


// mật khẩu lưu dạng "scrypt$salt$hash", không bao giờ lưu bản gốc
const scryptAsync = promisify(scrypt);

const hashPassword = async(password) => {
    const salt = randomBytes(16);
    const hash = await scryptAsync(password,salt,32);
    return `scrypt$${salt.toString('base64')}$${hash.toString('base64')}`;
}

const checkPassword = async(password,stored) => {
    const [type,salt,hash] = stored.split('$');
    if(type !== 'scrypt' || !salt || !hash) return false;
    const actual = await scryptAsync(password,Buffer.from(salt,'base64'),32);
    return timingSafeEqual(actual,Buffer.from(hash,'base64'));
}


// create user
const createUser = async(username,password,email) => {
    await query(`INSERT INTO gen_ai_edu.people("Username","Pass","Email")
        VALUES($1,$2,$3)`,[username,await hashPassword(password),email]);
}

// find id user
const findUser = async(username,password) => {
    const res = await query(`SELECT "PersonId","Pass" FROM gen_ai_edu.people
        WHERE "Username" = $1 ORDER BY "PersonId"`,[username])
    for(const user of res){
        if(await checkPassword(password,user.Pass)) return user.PersonId;
    }
    return -1;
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

// find data via id, chỉ trả về nếu bài làm thuộc về người dùng này
const findDataId = async(id,personId) => query(`SELECT * FROM gen_ai_edu."userData"
    WHERE "DataId" = $1 AND "PersonId" = $2`,[id,personId]);


/// find Column this one just for backend and server
const findColumnPerson = async(column) => query(`SELECT ${pg.escapeIdentifier(column)} FROM gen_ai_edu.people`);


export {findUser,findUserData,addNewData,createUser,findDataId,findColumnPerson};
