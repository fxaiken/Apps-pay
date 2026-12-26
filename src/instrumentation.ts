/**
 * Num servidor próprio (Railway, Docker) o site corre as suas tarefas de hora a hora.
 * Na Vercel não há processo permanente: usa-se um Cron Job.
 */
export function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NODE_ENV !== "production" || process.env.VERCEL) return;
  // Sem segredo definido, cria um só para este arranque: ninguém de fora o conhece.
  process.env.CRON_SECRET ||= crypto.randomUUID() + crypto.randomUUID();
  const run = async () => {
    // Sem email não há nada para enviar.
    if (!(process.env.BREVO_API_KEY || process.env.RESEND_API_KEY) || !process.env.MAIL_FROM) return;
    try {
      const response = await fetch(`http://127.0.0.1:${process.env.PORT || 3000}/api/cron`, { headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` } });
      if (!response.ok) console.error("Tarefas automáticas:", response.status);
    } catch (error) {
      console.error("Tarefas automáticas:", error);
    }
  };
  setInterval(run, Number(process.env.CRON_EVERY_MS) || 3_600_000).unref();
}
