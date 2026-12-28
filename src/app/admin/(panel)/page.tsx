import Link from "next/link";
import { redirect } from "next/navigation";
import { RevenueChart } from "@/components/admin/revenue";
import { getStaff, googleReady } from "@/lib/store/auth";
import { rows } from "@/lib/store/db";
import { day, money } from "@/lib/store/i18n";
import { IG } from "@/lib/store/instagram";
import { mailReady } from "@/lib/store/mail";
import { metrics } from "@/lib/store/metrics";

const SPANS = [7, 30, 90];

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
  const staff = await getStaff();
  if (!staff) redirect("/admin/login");
  if (!staff.perms.includes("orders")) return <><h1>Olá, {staff.name}</h1><p className="mt-3">Escolhe uma área no menu.</p></>;
  const asked = Number((await searchParams).dias);
  const span = SPANS.includes(asked) ? asked : 30;
  const m = await metrics(span);
  const log = staff.perms.includes("team") ? await rows("SELECT * FROM audit ORDER BY at DESC LIMIT 12") : [];
  const integrations: [string, boolean, string][] = [
    ["Pagamentos (PaySuite)", Boolean(process.env.PAYSUITE_TOKEN && process.env.PAYSUITE_WEBHOOK_SECRET), "PAYSUITE_TOKEN e PAYSUITE_WEBHOOK_SECRET"],
    ["Emails (Brevo ou Resend)", mailReady(), "BREVO_API_KEY (ou RESEND_API_KEY) e MAIL_FROM"], ["Entrar com Google", googleReady(), "GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET"],
    ["Assistente de compras", Boolean(process.env.ANTHROPIC_API_KEY), "ANTHROPIC_API_KEY"], ["Tarefas automáticas", Boolean(process.env.CRON_SECRET), "CRON_SECRET"],
  ];
  const pct = (n: number) => (m.visitors ? `${((n / m.visitors) * 100).toLocaleString("pt-PT", { maximumFractionDigits: 1 })}%` : "—");
  const [arrange] = await rows("SELECT COUNT(*) n FROM orders WHERE payment='pending' AND payment_id LIKE ?", [`${IG}%`]);
  const todo: [number, string, string][] = [[Number(arrange?.n ?? 0), "Encomendas à espera de pagamento pelo Instagram", "/admin/orders?ver=pending"], [m.open, "Encomendas pagas por enviar", "/admin/orders?ver=open"], [m.mismatch, "Pagamentos com valor a verificar", "/admin/orders?ver=pending"], [m.returns, "Devoluções por responder", "/admin/returns"], [m.reviews, "Avaliações por verificar", "/admin/reviews"], [m.messages, "Mensagens por responder", "/admin/messages"]];
  const waiting = todo.filter(([n]) => n);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3"><h1>Resumo</h1><nav aria-label="Período" className="flex gap-4">{SPANS.map((s) => <Link key={s} href={`/admin?dias=${s}`} aria-current={s === span ? "page" : undefined} className={s === span ? "font-semibold" : "link"}>{s} dias</Link>)}</nav></div>
      <section className="box"><h2>Por tratar</h2>{waiting.length ? <ul className="mt-2">{waiting.map(([n, text, to]) => <li key={to + text}><Link href={to} className="link inline-block py-1">{text}: <strong>{n}</strong></Link></li>)}</ul> : <p className="mt-2">Está tudo em dia.</p>}</section>
      <section className="box">
        <dl className="mb-6 grid grid-cols-2 gap-5 md:grid-cols-4">
          {([["Receita", money(m.revenue)], ["Vendas pagas", m.sales], ["Visitantes por dia, somados", m.visitors], ["Conversão", pct(m.sales)], ["Puseram no carrinho", pct(m.bags)], ["Chegaram ao checkout", pct(m.checkouts)], ["Carrinhos abandonados", `${m.abandoned} (${money(m.abandonedValue)})`], ["Encomendas por pagar", m.unpaid]] as const).map(([name, value]) => <div key={name}><dt className="quiet text-sm">{name}</dt><dd className="text-xl font-semibold">{value}</dd></div>)}
        </dl>
        <h2>Receita por dia</h2>
        {m.sales ? <RevenueChart days={m.days} /> : <p className="mt-2">Ainda não há vendas pagas neste período.</p>}
      </section>
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="box"><h2>Mais vendidos</h2>{m.products.length ? <table><thead><tr><th>Artigo</th><th>Unidades</th><th>Receita</th></tr></thead><tbody>{m.products.map((p) => <tr key={p.name}><td>{p.name}</td><td>{p.qty}</td><td>{money(p.revenue)}</td></tr>)}</tbody></table> : <p className="mt-2">Sem vendas neste período.</p>}</section>
        <section className="box"><h2>Coleções</h2>{m.collections.length ? <table><thead><tr><th>Coleção</th><th>Visitas</th><th>Unidades</th><th>Receita</th></tr></thead><tbody>{m.collections.map((c) => <tr key={c.name}><td>{c.name}</td><td>{c.views}</td><td>{c.qty}</td><td>{money(c.revenue)}</td></tr>)}</tbody></table> : <p className="mt-2">Sem visitas neste período.</p>}</section>
        <section className="box"><h2>De onde vêm</h2>{m.origins.length ? <table><thead><tr><th>Origem</th><th>Visitantes</th></tr></thead><tbody>{m.origins.map((o) => <tr key={o.name}><td>{o.name}</td><td>{o.visitors}</td></tr>)}</tbody></table> : <p className="mt-2">Sem visitas neste período.</p>}<p className="quiet mt-3 text-sm">Contagem sem cookies. Quem pede ao navegador para não ser seguido não entra nas contas.</p></section>
        <section className="box"><h2>Ligações externas</h2><table><tbody>{integrations.map(([name, on, vars]) => <tr key={name}><td>{name}</td><td>{on ? "Configurada" : <><strong>Por configurar</strong><br /><span className="quiet text-sm">{vars}</span></>}</td></tr>)}</tbody></table></section>
        {log.length > 0 && <section className="box xl:col-span-2"><h2>Últimas alterações da equipa</h2><div className="scroll"><table><tbody>{log.map((l, i) => <tr key={i}><td>{day(String(l.at), "pt", true)}</td><td>{String(l.who)}</td><td>{String(l.action)}</td></tr>)}</tbody></table></div></section>}
      </div>
    </div>
  );
}
