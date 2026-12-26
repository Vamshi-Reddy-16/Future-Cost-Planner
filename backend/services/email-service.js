import nodemailer from 'nodemailer';

const localMessages = [];

function localTransport() {
  return {
    async sendMail(message) {
      localMessages.push({ ...message, createdAt: new Date().toISOString() });
      return { messageId: `local-${localMessages.length}` };
    },
  };
}

function transport() {
  if ((process.env.EMAIL_TRANSPORT || (process.env.NODE_ENV === 'production' ? 'smtp' : 'local')) === 'local') return localTransport();
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS || !process.env.SMTP_FROM) throw new Error('SMTP configuration is incomplete');
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: String(process.env.SMTP_SECURE).toLowerCase() === 'true',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    disableFileAccess: true,
    disableUrlAccess: true,
  });
}

export async function sendEmail(message) {
  return transport().sendMail({ from: process.env.SMTP_FROM || 'Future Cost Planner <no-reply@localhost>', ...message });
}

export function drainLocalEmails() {
  return localMessages.splice(0, localMessages.length);
}
