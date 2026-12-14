import { Resend } from 'resend';
import { env } from '../config/env.js';

const getResendClient = () => {
  if (!env.resendApiKey || env.resendApiKey.startsWith('your_')) return null;
  return new Resend(env.resendApiKey);
};

export const sendBugNotificationEmail = async ({ to, subject, html }) => {
  const resend = getResendClient();
  if (!resend || !to) {
    return { skipped: true };
  }

  return resend.emails.send({
    from: env.emailFrom,
    to,
    subject,
    html,
  });
};
