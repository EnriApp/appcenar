import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

function createTransporter() {
  if (env.smtp.host && env.smtp.user && env.smtp.pass) {
    return nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.port === 465,
      auth: {
        user: env.smtp.user,
        pass: env.smtp.pass,
      },
    });
  }

  return nodemailer.createTransport({
    jsonTransport: true,
  });
}

export async function sendActivationEmail(params) {
  const transporter = createTransporter();
  const activationLink = `${env.appUrl}/confirm-email?token=${encodeURIComponent(params.token)}`;

  const info = await transporter.sendMail({
    from: env.smtp.from,
    to: params.to,
    subject: 'Activa tu cuenta en AppCenar',
    html: `
      <div style="font-family: sans-serif; max-width: 520px; margin: 0 auto;">
        <h2>Bienvenido a AppCenar, ${escapeHtml(params.name)}</h2>
        <p>Tu cuenta ha sido creada. Haz clic en el siguiente enlace para activar tu usuario:</p>
        <p><a href="${activationLink}">Activar mi cuenta</a></p>
        <p>Si no solicitaste este registro, puedes ignorar este mensaje.</p>
      </div>
    `,
  });

  if (!env.smtp.host && env.nodeEnv !== 'test') {
    console.info(`[Nodemailer Activation Email] To: ${params.to} | Link: ${activationLink}`);
    void info;
  }
}

export async function sendPasswordResetEmail(params) {
  const transporter = createTransporter();
  const resetLink = `${env.appUrl}/reset-password?token=${encodeURIComponent(params.token)}`;

  const info = await transporter.sendMail({
    from: env.smtp.from,
    to: params.to,
    subject: 'Restablecimiento de contraseña — AppCenar',
    html: `
      <div style="font-family: sans-serif; max-width: 520px; margin: 0 auto;">
        <h2>Restablecer contraseña</h2>
        <p>Hola ${escapeHtml(params.name)}, recibimos una solicitud para restablecer tu contraseña.</p>
        <p><a href="${resetLink}">Cambiar contraseña</a></p>
        <p>Este enlace es de un solo uso y expirará pronto.</p>
      </div>
    `,
  });

  if (!env.smtp.host && env.nodeEnv !== 'test') {
    console.info(`[Nodemailer Password Reset] To: ${params.to} | Link: ${resetLink}`);
    void info;
  }
}

function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
