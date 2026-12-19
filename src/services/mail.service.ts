import nodemailer from 'nodemailer';
import env from '../config/env';

const transporter = env.mail.mode === 'smtp'
    ? nodemailer.createTransport({
        host: env.mail.host,
        port: env.mail.port,
        secure: env.mail.port === 465,
        auth: env.mail.user ? { user: env.mail.user, pass: env.mail.pass } : undefined,
    })
    : nodemailer.createTransport({ jsonTransport: true });

export interface MailInput { to: string | string[]; subject: string; text: string }

export async function send({ to, subject, text }: MailInput) {
    const recipients = Array.isArray(to) ? to.join(',') : to;
    try {
        const info = await transporter.sendMail({ from: env.mail.from, to: recipients, subject, text });
        if (env.mail.mode !== 'smtp') {
            console.log(`[mail:mock] to=${recipients} | subject="${subject}"\n${text}\n`);
        }
        return info;
    } catch (e) {
        // Лист не повинен валити основний запит
        console.error('[mail] failed:', (e as Error).message);
        return null;
    }
}
