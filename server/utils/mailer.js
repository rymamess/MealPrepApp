// Envoi d'e-mails via l'API HTTP de Resend (https://resend.com).
// Sans RESEND_API_KEY (dev local), le contenu est simplement loggé.

export async function sendMail({ to, subject, text }) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.log(`[mailer] RESEND_API_KEY absent — e-mail non envoyé.\nÀ: ${to}\nSujet: ${subject}\n${text}`);
    return;
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.MAIL_FROM || "MealPrep <onboarding@resend.dev>",
      to: [to],
      subject,
      text,
    }),
  });
  if (!res.ok) {
    throw new Error(`Échec de l'envoi de l'e-mail (${res.status}): ${await res.text()}`);
  }
}
