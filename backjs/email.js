import nodemailer from 'nodemailer'

const canSendEmail = () => Boolean(process.env.EMAIL_USER && process.env.APP_PASS);

// mặc định dùng Gmail, đặt SMTP_HOST và SMTP_PORT nếu dùng dịch vụ khác
const createTransport = () => nodemailer.createTransport({
    ...(process.env.SMTP_HOST
        ? {host: process.env.SMTP_HOST,port: Number(process.env.SMTP_PORT) || 587}
        : {service: 'gmail'}),
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.APP_PASS
    }
})

const sendResetEmail = async(to,username,link) => {
    await createTransport().sendMail({
        from: {name: 'Gen AI Edu',address: process.env.EMAIL_USER},
        to,
        subject: 'Đặt lại mật khẩu Gen AI Edu',
        text: `Chào ${username},

Mở link sau để đặt mật khẩu mới (hết hạn sau 30 phút, chỉ dùng được một lần):
${link}

Nếu bạn không yêu cầu, hãy bỏ qua email này. Mật khẩu của bạn vẫn giữ nguyên.

Gen AI Edu`
    });
}

const sendEmail = async(Email) => {
    let send = createTransport()

    let mailOption = {
        from: process.env.EMAIL_USER,
        to:  Email,
        subject: `Đừng Quên Thời Gian Học Mỗi Ngày Cùng Gen AI Edu!`,
        text: `Thân gửi bạn,
Chỉ muốn nhắc nhẹ rằng, hôm nay là một ngày tuyệt vời để tiếp tục hành trình học tập của bạn. Chỉ cần dành ra một ít thời gian mỗi ngày, bạn sẽ tiến bộ và đạt được những mục tiêu đã đề ra.

Hãy đăng nhập vào Gen AI Edu và dành ít nhất 15 phút cho việc học hôm nay!

Hãy để mỗi ngày là một bước tiến nhỏ nhưng chắc chắn đến thành công. Chúc bạn có một buổi học tập hiệu quả và thú vị!

Trân trọng,

Gen AI Edu`
    };


    send.sendMail(mailOption,(err,res) => {
        if(err)console.log(err)
        else console.log('Email response: ',res.response)
    })
}

export {sendEmail,canSendEmail,sendResetEmail}
