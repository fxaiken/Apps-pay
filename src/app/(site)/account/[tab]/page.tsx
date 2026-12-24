import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { FavoritesGrid } from "@/components/site/favorites";
import { ActionForm, Field } from "@/components/site/form";
import { Img, L } from "@/components/site/bits";
import { ZoneSelect } from "@/components/site/zones";
import { getUser, type User } from "@/lib/store/auth";
import { rows, run } from "@/lib/store/db";
import { day, href, money, pick, tx } from "@/lib/store/i18n";
import { PAYMENT, STATUS, userOrders } from "@/lib/store/orders";
import { getLang, getStore } from "@/lib/store/request";
import { episodeLabel } from "@/components/site/episode";
import type { Address, Lang } from "@/lib/store/types";
import { cn } from "@/lib/utils";
import { changePassword, deleteAccount, deleteAddress, requestReturn, saveAddress, saveNotify, saveProfile, sendMessage, signOut, submitReview } from "../actions";

export const metadata: Metadata = { title: "Account", robots: { index: false } };

const TABS: [string, string, string][] = [
  ["orders", "Encomendas", "Orders"], ["early", "Acesso antecipado", "Early access"], ["favorites", "Favoritos", "Saved"], ["addresses", "Moradas", "Addresses"], ["returns", "Devoluções", "Returns"], ["profile", "Perfil e avisos", "Profile and notices"], ["help", "Apoio", "Support"],
];

async function Orders({ user, lang }: { user: User; lang: Lang }) {
  const t = tx(lang);
  // Com o email confirmado, juntam-se à conta as compras feitas como convidado.
  if (user.verified) await run("UPDATE orders SET user_id=? WHERE user_id IS NULL AND email=?", [user.id, user.email]);
  const [orders, reviewed] = await Promise.all([userOrders(user.id), rows("SELECT product_id,status FROM reviews WHERE user_id=?", [user.id])]);
  const done = new Set(reviewed.map((r) => String(r.product_id)));
  const waiting = new Set(reviewed.filter((r) => r.status === "pending").map((r) => String(r.product_id)));
  if (!orders.length) return <div className="flex flex-col items-start gap-6"><p className="lead">{t("Ainda não há encomendas nesta conta.", "No orders on this account yet.")}</p><L href="/shop" className="btn">{t("Ir à loja", "Go to the shop")}</L></div>;
  return (
    <ul>
      {orders.map((o) => {
        const products = [...new Map(o.data.items.map((i) => [i.id, i])).values()].filter((i) => !done.has(i.id));
        return (
          <li key={o.id} className="line border-t py-6 last:border-b">
            <div className="flex flex-wrap justify-between gap-x-8 gap-y-1">
              <p><strong>{o.payment === "paid" ? STATUS[o.status][lang] : PAYMENT[o.payment][lang]}</strong><br /><span className="quiet text-sm">{day(o.createdAt, lang)}, {o.id}</span></p>
              <p className="num font-semibold">{money(o.total, lang)}</p>
            </div>
            <ul className="mt-4 flex flex-wrap gap-x-8 gap-y-3">
              {o.data.items.map((i) => (
                <li key={`${i.sku}${i.size}`} className="flex items-center gap-3">
                  <span className="relative block size-16 bg-[#e4dccb]">{i.image && <Img src={i.image} alt="" sizes="64px" className="object-contain p-1" />}</span>
                  <span className="text-sm">{i.name}<br /><span className="quiet">{[i.color, i.size, i.qty > 1 && `× ${i.qty}`].filter(Boolean).join(", ")}</span></span>
                </li>
              ))}
            </ul>
            {o.tracking && <p className="mt-4">{t("Seguimento", "Tracking")}: {/^https:\/\//.test(o.tracking) ? <a href={o.tracking} className="link" rel="noopener" target="_blank">{o.tracking}</a> : <strong>{o.tracking}</strong>}</p>}
            {o.data.items.some((i) => waiting.has(i.id)) && <p role="status" className="quiet mt-4">{t("Obrigado. A tua avaliação fica visível depois de verificada.", "Thank you. Your review goes live once it’s checked.")}</p>}
            {o.payment === "paid" && o.status === "delivered" && products.map((p) => (
              <details key={p.id} className="mt-4">
                <summary className="link inline-flex min-h-11 cursor-pointer list-none items-center">{t("Avaliar", "Review")} {p.name}</summary>
                <ActionForm action={submitReview} submit={t("Enviar avaliação", "Send review")} hideOnOk className="max-w-lg pt-3">
                  <input type="hidden" name="order" value={o.id} /><input type="hidden" name="product" value={p.id} />
                  <label className="block"><span className="text-sm">{t("Nota", "Rating")}</span><select name="rating" required defaultValue="" className="field"><option value="" disabled>{t("Escolher", "Choose")}</option>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n}/5</option>)}</select></label>
                  <label className="block"><span className="text-sm">{t("O que achaste?", "What did you think?")}</span><textarea name="body" required rows={3} maxLength={2000} className="field" /></label>
                  <label className="block"><span className="text-sm">{t("Fotografias (até 3)", "Photos (up to 3)")}</span><input type="file" name="photos" accept="image/*" multiple className="mt-2 block" /></label>
                </ActionForm>
              </details>
            ))}
          </li>
        );
      })}
    </ul>
  );
}

async function Returns({ user, lang }: { user: User; lang: Lang }) {
  const t = tx(lang);
  const [orders, list] = await Promise.all([userOrders(user.id), rows("SELECT * FROM returns WHERE user_id=? ORDER BY created_at DESC", [user.id])]);
  const eligible = orders.filter((o) => o.payment === "paid" && ["shipped", "delivered"].includes(o.status) && !list.some((r) => r.order_id === o.id && ["requested", "approved"].includes(String(r.status))));
  const states: Record<string, string> = { requested: t("Em análise", "Under review"), approved: t("Aceite", "Accepted"), rejected: t("Recusado", "Declined"), completed: t("Concluído", "Completed") };
  return (
    <div className="flex flex-col gap-12">
      {list.length > 0 && <ul>{list.map((r) => <li key={String(r.id)} className="line border-t py-4 last:border-b"><strong>{states[String(r.status)]}</strong>, {String(r.order_id)}<br />{r.note ? String(r.note) : <span className="quiet">{String(r.reason)}</span>}</li>)}</ul>}
      {eligible.length === 0 && !list.length && <p className="lead">{t("Quando uma encomenda sair, podes pedir a devolução aqui.", "Once an order has shipped, you can ask to return it here.")}</p>}
      {eligible.map((o) => (
        <section key={o.id}>
          <h2 className="mb-3 font-semibold">{o.id}, {day(o.createdAt, lang)}</h2>
          <ActionForm action={requestReturn} submit={t("Pedir devolução", "Request a return")} className="max-w-lg">
            <input type="hidden" name="order" value={o.id} />
            <fieldset><legend className="sr-only">{t("Artigos", "Items")}</legend>{o.data.items.map((i) => <label key={`${i.sku}${i.size}`} className="flex min-h-11 items-center gap-3"><input type="checkbox" name="item" value={`${i.sku}:${i.size}`} className="size-5 accent-current" />{[i.name, i.color, i.size].filter(Boolean).join(", ")}</label>)}</fieldset>
            <label className="block"><span className="text-sm">{t("Motivo", "Reason")}</span><textarea name="reason" required rows={3} maxLength={1000} className="field" /></label>
          </ActionForm>
        </section>
      ))}
    </div>
  );
}

export default async function AccountTab({ params }: { params: Promise<{ tab: string }> }) {
  const [{ tab }, lang, user, store] = await Promise.all([params, getLang(), getUser(), getStore()]);
  if (!TABS.some(([key]) => key === tab)) notFound();
  if (!user) redirect(href(lang, "/account/login"));
  const t = tx(lang);
  const zones = store.docs.zone.filter((z) => z.active);
  const addresses = tab === "addresses" ? (await rows("SELECT id,data FROM addresses WHERE user_id=?", [user.id])).map((r) => ({ ...(JSON.parse(String(r.data)) as Address), id: String(r.id) })) : [];
  const early = store.episodes.filter((e) => e.state === "members" || e.secret || (e.membersAt && e.state === "soon"));

  return (
    <div className="tone tone-cream pad min-h-[80dvh] pt-10 pb-24 lg:pt-14">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <h1 className="wide wide-lg">{user.name ? user.name.split(" ")[0] : t("A minha conta", "My account")}</h1>
        <form action={signOut}><button type="submit" className="link min-h-11">{t("Sair", "Sign out")}</button></form>
      </div>
      <div className="grid gap-10 lg:grid-cols-[14rem_1fr] lg:gap-16">
        <nav aria-label={t("Conta", "Account")} className="snap line -mx-[var(--pad)] gap-6 border-b px-[var(--pad)] lg:mx-0 lg:flex-col lg:gap-0 lg:border-b-0 lg:px-0">
          {TABS.map(([key, pt, en]) => <L key={key} href={`/account/${key}`} aria-current={key === tab ? "page" : undefined} className={cn("inline-flex min-h-11 items-center", key === tab ? "font-semibold underline underline-offset-8" : "quiet hover:underline")}>{t(pt, en)}</L>)}
        </nav>
        <div className="min-w-0">
          {tab === "orders" && <Orders user={user} lang={lang} />}
          {tab === "returns" && <Returns user={user} lang={lang} />}
          {tab === "favorites" && <FavoritesGrid products={store.products} />}
          {tab === "early" && (early.length ? (
            <ul>{early.map((e) => <li key={e.id} className="line border-t py-5 last:border-b"><L href={`/episodes/${e.id}`} className="group flex flex-wrap justify-between gap-3"><span><span className="quiet">{e.col?.name}, {episodeLabel(e, lang)}</span><span className="bone bone-md block group-hover:underline">{pick(lang, e.title)}</span></span><strong>{e.state === "members" ? t("Aberto para ti", "Open to you") : e.membersAt ? day(e.membersAt, lang, true) : t("Secreto", "Secret")}</strong></L></li>)}</ul>
          ) : <p className="lead">{t("Neste momento não há nada aberto só para membros.", "There’s nothing open to members only right now.")} <L href="/members" className="link">Members Club</L></p>)}
          {tab === "addresses" && (
            <div className="flex flex-col gap-12">
              {addresses.length > 0 && <ul className="grid gap-6 sm:grid-cols-2">{addresses.map((a) => <li key={a.id} className="line border-t pt-4"><p>{a.firstName} {a.lastName}<br />{a.address}{a.address2 && `, ${a.address2}`}<br />{[a.postalCode, a.city, a.province].filter(Boolean).join(", ")}<br />{a.phone}</p><ActionForm action={deleteAddress} submit={t("Apagar", "Delete")} ghost className="mt-3"><input type="hidden" name="id" value={a.id} /></ActionForm></li>)}</ul>}
              <section className="max-w-2xl">
                <h2 className="wide wide-md mb-5">{t("Nova morada", "New address")}</h2>
                <ActionForm action={saveAddress} submit={t("Guardar morada", "Save address")} className="grid gap-5 sm:grid-cols-2">
                  <Field label={t("Nome", "First name")} name="firstName" autoComplete="given-name" required />
                  <Field label={t("Apelido", "Last name")} name="lastName" autoComplete="family-name" required />
                  <ZoneSelect zones={zones} className="sm:col-span-2" />
                  <Field label={t("Morada", "Address")} name="address" autoComplete="address-line1" required className="sm:col-span-2" />
                  <Field label={t("Bairro, apartamento", "Area, apartment")} name="address2" optional={t("opcional", "optional")} className="sm:col-span-2" />
                  <Field label={t("Cidade", "City")} name="city" autoComplete="address-level2" required />
                  <Field label={t("Código postal", "Postal code")} name="postalCode" autoComplete="postal-code" optional={t("opcional", "optional")} />
                  <Field label={t("Telefone", "Phone")} name="phone" type="tel" autoComplete="tel" required className="sm:col-span-2" />
                </ActionForm>
              </section>
            </div>
          )}
          {tab === "profile" && (
            <div className="grid max-w-4xl gap-14 md:grid-cols-2">
              <section><h2 className="wide wide-md mb-5">{t("Perfil", "Profile")}</h2>
                <ActionForm action={saveProfile} submit={t("Guardar", "Save")}>
                  <Field label={t("Nome", "Name")} name="name" defaultValue={user.name} autoComplete="name" />
                  <p><span className="text-sm">Email</span><br />{user.email}</p>
                  <label className="block"><span className="text-sm">{t("Língua dos emails", "Language for emails")}</span><select name="lang" defaultValue={user.lang} className="field"><option value="pt">Português</option><option value="en">English</option></select></label>
                </ActionForm>
              </section>
              <section><h2 className="wide wide-md mb-5">{t("Avisos", "Notices")}</h2>
                <ActionForm action={saveNotify} submit={t("Guardar", "Save")}>
                  <label className="flex items-start gap-3"><input type="checkbox" name="notify" defaultChecked={user.notify} className="mt-1 size-5 accent-current" />{t("Quero receber por email os avisos do Members Club. Posso desligar quando quiser.", "I want Members Club notices by email. I can turn this off at any time.")}</label>
                </ActionForm>
              </section>
              <section><h2 className="wide wide-md mb-5">{t("Palavra-passe", "Password")}</h2>
                <ActionForm action={changePassword} submit={t("Mudar", "Change")}>
                  {user.hasPassword && <Field label={t("Atual", "Current")} name="current" type="password" autoComplete="current-password" required />}
                  <Field label={t("Nova (10 caracteres ou mais)", "New (10 characters or more)")} name="password" type="password" autoComplete="new-password" minLength={10} required />
                </ActionForm>
              </section>
              <section><h2 className="wide wide-md mb-5">{t("Apagar conta", "Delete account")}</h2>
                <p className="quiet mb-4">{t("Apaga perfil, moradas, favoritos e avisos. Não dá para desfazer.", "Deletes your profile, addresses, saved items and notices. This can’t be undone.")}</p>
                <ActionForm action={deleteAccount} submit={t("Apagar conta", "Delete account")} ghost><Field label={t("Escreve o teu email para confirmar", "Type your email to confirm")} name="confirm" autoComplete="off" required /></ActionForm>
              </section>
            </div>
          )}
          {tab === "help" && (
            <ActionForm action={sendMessage} submit={t("Enviar", "Send")} hideOnOk className="max-w-xl">
              <input type="hidden" name="name" value={user.name} /><input type="hidden" name="email" value={user.email} />
              <Field label={t("Referência da encomenda", "Order reference")} name="order" optional={t("opcional", "optional")} />
              <label className="block"><span className="text-sm">{t("Mensagem", "Message")}</span><textarea name="body" required rows={5} maxLength={3000} className="field" /></label>
            </ActionForm>
          )}
        </div>
      </div>
    </div>
  );
}
