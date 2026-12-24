import { L } from "@/components/site/bits";
import { getTx } from "@/lib/store/request";

export default async function NotFound() {
  const t = await getTx();
  return (
    <div className="pad flex min-h-[75dvh] flex-col items-start justify-center gap-6 py-20">
      <h1 className="bone bone-xl">404</h1>
      <p className="lead">{t("Esta página não existe, ou ainda não estreou.", "This page doesn’t exist, or hasn’t premiered yet.")}</p>
      <L href="/" className="btn">{t("Voltar ao início", "Back to home")}</L>
    </div>
  );
}
