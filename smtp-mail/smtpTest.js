const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  host: "sandbox.smtp.mailtrap.io",
  port: 2525,
  auth: {
    user: "320ac0fe4cfad4",
    pass: "4f8bd0a1fb1f31",
  },
});

/**
 * Gửi OTP qua email
 * @param {string} to     - email người nhận
 * @param {string} otp    - mã OTP 6 số
 */
async function sendOtpMail(to, otp) {
  await transporter.sendMail({
    from: '"TechStore" <no-reply@techstore.vn>',
    to,
    subject: "Mã OTP đặt lại mật khẩu",
    text: `Mã OTP của bạn là: ${otp}\nMã có hiệu lực trong 5 phút. Không chia sẻ mã này cho bất kỳ ai.`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;border:1px solid #eee;border-radius:8px">
        <h2 style="color:#1a1a1a">Đặt lại mật khẩu</h2>
        <p>Bạn vừa yêu cầu đặt lại mật khẩu. Dùng mã OTP bên dưới:</p>
        <div style="font-size:36px;font-weight:bold;letter-spacing:8px;text-align:center;padding:16px;background:#f5f5f5;border-radius:6px;margin:16px 0">
          ${otp}
        </div>
        <p style="color:#666;font-size:13px">Mã có hiệu lực trong <strong>5 phút</strong>. Nếu bạn không yêu cầu điều này, hãy bỏ qua email này.</p>
      </div>
    `,
  });
}

module.exports = sendOtpMail;