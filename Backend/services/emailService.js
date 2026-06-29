import nodemailer from "nodemailer";

let emailTransporter = null;

if (process.env.EMAIL_HOST && process.env.EMAIL_USER && process.env.EMAIL_PASS) {
    emailTransporter = nodemailer.createTransport({
        host: process.env.EMAIL_HOST,
        port: Number.parseInt(process.env.EMAIL_PORT || "587", 10),
        secure: process.env.EMAIL_PORT === "465",
        auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASS,
        },
    });
    console.log("Nodemailer email service configured.");
} else {
    console.warn("Email SMTP credentials missing. Password reset email delivery is unavailable until configured.");
}

export const isEmailConfigured = () => Boolean(emailTransporter);

export const sendEmail = async ({ to, subject, html }) => {
    if (!emailTransporter) {
        throw new Error("SMTP credentials are not configured. Add EMAIL_HOST, EMAIL_USER, and EMAIL_PASS.");
    }

    await emailTransporter.sendMail({
        from: process.env.EMAIL_FROM || '"SparkGPT" <no-reply@sparkgpt.com>',
        to,
        subject,
        html,
    });
};
