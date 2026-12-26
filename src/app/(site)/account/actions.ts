"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/site/form";
import { checkPassword, consumeToken, createToken, endSession, getUser, hashPassword, newId, startSession } from "@/lib/store/auth";
import { siteUrl } from "@/lib/store/content";
import { allow, getDb, one, run } from "@/lib/store/db";
import { href } from "@/lib/store/i18n";
import { mailReady, sendMail } from "@/lib/store/mail";
import { BadImage, storeImage } from "@/lib/store/media";
import { EMAIL, cleanPhone } from "@/lib/store/order";
import { getOrder, PAYMENT, STATUS } from "@/lib/store/orders";
import { clientIp, getLang, getTx } from "@/lib/store/request";

const str = (data: FormData, key: string, max = 200) => String(data.get(key) ?? "").trim().slice(0, max);

async function guard(name: string, max: number): Promise<string | null> {
  const t = await getTx();
  if (!(await getDb())) return t("As contas estão indisponíveis neste momento.", "Accounts are unavailable right now.");
  if (!(await allow(`${name}:${await clientIp()}`, max, 900))) return t("Demasiadas tentativas. Espera um quarto de hora.", "Too many attempts. Wait fifteen minutes.");
  return null;
}

async function mailToken(userId: string, email: string, purpose: "reset" | "verify") {
  const [t, lang] = await Promise.all([getTx(), getLang()]);
  const token = await createToken(userId, purpose, purpose === "reset" ? 1 : 72);
  const url = `${siteUrl()}${href(lang, purpose === "reset" ? "/account/reset" : "/account/verify")}?t=${token}`;
  await sendMail([purpose === "reset"
    ? { to: email, lang, subject: t("Nova palavra-passe", "New password"), text: t("Pediste para mudar a palavra-passe. O link serve durante uma hora e uma só vez. Se não foste tu, ignora este email.", "You asked to change your password. The link works once, for one hour. If this wasn’t you, ignore this email."), action: { label: t("Escolher palavra-passe", "Choose a password"), url } }
    : { to: email, lang, subject: t("Confirma o teu email", "Confirm your email"), text: t("A tua conta NIGHTRAID está criada. Confirma que este email é teu para juntarmos à conta as encomendas feitas com ele.", "Your NIGHTRAID account is ready. Confirm this email is yours so we can add orders made with it to your account."), action: { label: t("Confirmar", "Confirm"), url } }]);
}

export async function signIn(_: FormState, data: FormData): Promise<FormState> {
  const [t, lang] = await Promise.all([getTx(), getLang()]);
  const email = str(data, "email").toLowerCase();
  const stop = (await guard("login", 15)) ?? ((await allow(`login:${email}`, 10, 900)) ? null : t("Demasiadas tentativas. Espera um quarto de hora.", "Too many attempts. Wait fifteen minutes."));
  if (stop) return { error: stop };
  const user = await one("SELECT id,password FROM users WHERE email=?", [email]);
  if (!(await checkPassword(String(data.get("password") ?? "").slice(0, 200), user?.password as string | null)) || !user) return { error: t("Email ou palavra-passe errados.", "Wrong email or password.") };
  await startSession("user", String(user.id));
  redirect(href(lang, "/account"));
}

export async function signUp(_: FormState, data: FormData): Promise<FormState> {
  const [t, lang] = await Promise.all([getTx(), getLang()]);
  const stop = await guard("signup", 8);
  if (stop) return { error: stop };
  const email = str(data, "email").toLowerCase();
  const password = String(data.get("password") ?? "").slice(0, 200);
  if (!EMAIL.test(email)) return { error: t("Confirma o email.", "Check the email.") };
  if (password.length < 10) return { error: t("A palavra-passe precisa de 10 caracteres ou mais.", "The password needs 10 characters or more.") };
  const id = newId();
  const created = await run("INSERT OR IGNORE INTO users(id,email,name,password,lang,created_at) VALUES(?,?,?,?,?,?)", [id, email, str(data, "name", 80), await hashPassword(password), lang, new Date().toISOString()]);
  if (!created) return { error: t("Não foi possível criar a conta. Se já tens uma, entra.", "We couldn’t create the account. If you already have one, sign in.") };
  if (mailReady()) await mailToken(id, email, "verify");
  await startSession("user", id);
  redirect(href(lang, "/account"));
}

export async function signOut(): Promise<void> {
  await endSession("user");
  redirect(href(await getLang(), "/"));
}

export async function requestReset(_: FormState, data: FormData): Promise<FormState> {
  const t = await getTx();
  const stop = await guard("reset", 5);
  if (stop) return { error: stop };
  if (!mailReady()) return { error: t("A recuperação por email ainda não está ligada. Fala com o apoio.", "Recovery by email isn’t connected yet. Contact support.") };
  const email = str(data, "email").toLowerCase();
  const user = await one("SELECT id FROM users WHERE email=?", [email]);
  if (user) await mailToken(String(user.id), email, "reset");
  return { ok: t("Se houver uma conta com esse email, o link já vai a caminho.", "If there’s an account with that email, the link is on its way.") };
}

export async function resetPassword(_: FormState, data: FormData): Promise<FormState> {
  const [t, lang] = await Promise.all([getTx(), getLang()]);
  const stop = await guard("reset", 10);
  if (stop) return { error: stop };
  const password = String(data.get("password") ?? "").slice(0, 200);
  if (password.length < 10) return { error: t("A palavra-passe precisa de 10 caracteres ou mais.", "The password needs 10 characters or more.") };
  const userId = await consumeToken(str(data, "token"), "reset");
  if (!userId) return { error: t("Este link já não serve. Pede outro.", "This link no longer works. Ask for another.") };
  await run("UPDATE users SET password=?, verified=1 WHERE id=?", [await hashPassword(password), userId]);
  await run("DELETE FROM sessions WHERE user_id=? AND realm='user'", [userId]);
  await startSession("user", userId);
  redirect(href(lang, "/account"));
}

export async function verifyEmail(_: FormState, data: FormData): Promise<FormState> {
  const t = await getTx();
  const userId = (await getDb()) ? await consumeToken(str(data, "token"), "verify") : null;
  if (!userId) return { error: t("Este link já não serve.", "This link no longer works.") };
  await run("UPDATE users SET verified=1 WHERE id=?", [userId]);
  return { ok: t("Email confirmado.", "Email confirmed.") };
}

async function member() {
  const user = await getUser();
  if (!user) redirect(href(await getLang(), "/account/login"));
  return user;
}

export async function saveProfile(_: FormState, data: FormData): Promise<FormState> {
  const [t, user] = await Promise.all([getTx(), member()]);
  await run("UPDATE users SET name=?, lang=? WHERE id=?", [str(data, "name", 80), data.get("lang") === "en" ? "en" : "pt", user.id]);
  revalidatePath("/account", "layout");
  return { ok: t("Guardado.", "Saved.") };
}

export async function changePassword(_: FormState, data: FormData): Promise<FormState> {
  const [t, user] = await Promise.all([getTx(), member()]);
  const stop = await guard("password", 10);
  if (stop) return { error: stop };
  const row = await one("SELECT password FROM users WHERE id=?", [user.id]);
  if (user.hasPassword && !(await checkPassword(String(data.get("current") ?? "").slice(0, 200), row?.password as string))) return { error: t("A palavra-passe atual está errada.", "The current password is wrong.") };
  const password = String(data.get("password") ?? "").slice(0, 200);
  if (password.length < 10) return { error: t("A palavra-passe precisa de 10 caracteres ou mais.", "The password needs 10 characters or more.") };
  await run("UPDATE users SET password=? WHERE id=?", [await hashPassword(password), user.id]);
  await run("DELETE FROM sessions WHERE user_id=? AND realm='user'", [user.id]);
  await startSession("user", user.id);
  return { ok: t("Palavra-passe mudada. As outras sessões foram terminadas.", "Password changed. Other sessions were signed out.") };
}

export async function saveNotify(_: FormState, data: FormData): Promise<FormState> {
  const [t, user, lang] = await Promise.all([getTx(), member(), getLang()]);
  const on = data.get("notify") === "on";
  await run("UPDATE users SET notify=? WHERE id=?", [on ? 1 : 0, user.id]);
  if (on) await run("INSERT INTO subscribers VALUES(?,'members',?,?,?,NULL) ON CONFLICT DO NOTHING", [user.email, lang, newId(24), new Date().toISOString()]);
  else await run("DELETE FROM subscribers WHERE email=? AND topic='members'", [user.email]);
  revalidatePath("/account", "layout");
  return { ok: t("Guardado.", "Saved.") };
}

export async function saveAddress(_: FormState, data: FormData): Promise<FormState> {
  const [t, user] = await Promise.all([getTx(), member()]);
  const [country, province] = str(data, "zone").split("|");
  const address = {
    firstName: str(data, "firstName"), lastName: str(data, "lastName"), phone: cleanPhone(str(data, "phone"), country) ?? "", address: str(data, "address"), address2: str(data, "address2"),
    city: str(data, "city"), country, province, postalCode: str(data, "postalCode", 20),
  };
  if (!address.phone) return { error: t("Confirma o telefone.", "Check the phone number.") };
  if (!address.firstName || !address.lastName || !address.address || !address.city || !province) return { error: t("Faltam dados na morada.", "The address is incomplete.") };
  const n = await one("SELECT COUNT(*) n FROM addresses WHERE user_id=?", [user.id]);
  if (Number(n?.n) >= 10) return { error: t("Já tens 10 moradas guardadas.", "You already have 10 saved addresses.") };
  await run("INSERT INTO addresses VALUES(?,?,?)", [newId(), user.id, JSON.stringify(address)]);
  revalidatePath("/account", "layout");
  return { ok: t("Morada guardada.", "Address saved.") };
}

export async function deleteAddress(_: FormState, data: FormData): Promise<FormState> {
  const user = await member();
  await run("DELETE FROM addresses WHERE id=? AND user_id=?", [str(data, "id"), user.id]);
  revalidatePath("/account", "layout");
  return {};
}

export async function requestReturn(_: FormState, data: FormData): Promise<FormState> {
  const [t, user] = await Promise.all([getTx(), member()]);
  const order = await getOrder(str(data, "order"));
  if (!order || order.userId !== user.id || order.payment !== "paid" || !["shipped", "delivered"].includes(order.status)) return { error: t("Esta encomenda ainda não pode ser devolvida.", "This order can’t be returned yet.") };
  const items = data.getAll("item").map(String).filter((i) => order.data.items.some((x) => `${x.sku}:${x.size}` === i));
  const reason = str(data, "reason", 1000);
  if (!items.length || !reason) return { error: t("Escolhe os artigos e diz-nos o motivo.", "Choose the items and tell us why.") };
  if (await one("SELECT 1 FROM returns WHERE order_id=? AND status IN ('requested','approved')", [order.id])) return { error: t("Já há um pedido aberto para esta encomenda.", "There’s already an open request for this order.") };
  await run("INSERT INTO returns VALUES(?,?,?,?,?,'requested','',?)", [newId(), order.id, user.id, JSON.stringify(items), reason, new Date().toISOString()]);
  revalidatePath("/account", "layout");
  return { ok: t("Pedido recebido. A resposta aparece aqui.", "Request received. The answer will show up here.") };
}

export async function submitReview(_: FormState, data: FormData): Promise<FormState> {
  const [t, user] = await Promise.all([getTx(), member()]);
  const order = await getOrder(str(data, "order"));
  const product = str(data, "product");
  // Só avalia quem comprou e já recebeu.
  if (!order || order.userId !== user.id || order.payment !== "paid" || order.status !== "delivered" || !order.data.items.some((i) => i.id === product)) return { error: t("Só podes avaliar o que já recebeste.", "You can only review what you’ve received.") };
  const rating = Number(data.get("rating"));
  const body = str(data, "body", 2000);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5 || !body) return { error: t("Escolhe uma nota e escreve umas linhas.", "Choose a rating and write a few lines.") };
  if (await one("SELECT 1 FROM reviews WHERE product_id=? AND user_id=?", [product, user.id])) return { error: t("Já avaliaste esta peça.", "You’ve already reviewed this piece.") };
  try {
    const photos: string[] = [];
    for (const file of data.getAll("photos").slice(0, 3)) if (file instanceof File && file.size) photos.push(await storeImage(file, 1600));
    await run("INSERT INTO reviews VALUES(?,?,?,?,?,?,?,?,'pending',?)", [newId(), product, user.id, order.id, user.name.split(" ")[0] || t("Cliente", "Customer"), rating, body, JSON.stringify(photos), new Date().toISOString()]);
  } catch (error) {
    if (error instanceof BadImage) return { error: t("Uma das fotografias não serve. Usa imagens até 4 MB.", "One of the photos won’t work. Use images up to 4 MB.") };
    throw error;
  }
  revalidatePath("/account", "layout");
  return { ok: t("Obrigado. A avaliação fica visível depois de verificada.", "Thank you. Your review goes live once it’s checked.") };
}

export async function sendMessage(_: FormState, data: FormData): Promise<FormState> {
  const t = await getTx();
  const stop = await guard("message", 5);
  if (stop) return { error: stop };
  const email = str(data, "email").toLowerCase();
  const body = str(data, "body", 3000);
  if (!EMAIL.test(email) || !body) return { error: t("Falta o email ou a mensagem.", "The email or the message is missing.") };
  const user = await getUser();
  await run("INSERT INTO messages VALUES(?,?,?,?,?,?,'open',?)", [newId(), user?.id ?? null, str(data, "name", 80), email, str(data, "order", 40), body, new Date().toISOString()]);
  return { ok: t("Recebemos a mensagem. Respondemos para o teu email.", "We’ve got your message. We’ll reply to your email.") };
}

export async function trackOrder(_: FormState, data: FormData): Promise<FormState> {
  const [t, lang] = await Promise.all([getTx(), getLang()]);
  const stop = await guard("track-order", 20);
  if (stop) return { error: stop };
  const order = await getOrder(str(data, "ref", 60).toUpperCase());
  if (!order || order.data.email !== str(data, "email").toLowerCase()) return { error: t("Não encontrámos essa encomenda com esse email.", "We couldn’t find that order with that email.") };
  const state = order.payment === "paid" ? STATUS[order.status][lang] : PAYMENT[order.payment][lang];
  return { ok: `${order.id}: ${state}${order.tracking ? `. ${t("Seguimento", "Tracking")}: ${order.tracking}` : ""}` };
}

/** Apaga a conta e os dados pessoais ligados a ela. As encomendas ficam, por obrigação contabilística, sem ligação à conta. */
export async function deleteAccount(_: FormState, data: FormData): Promise<FormState> {
  const [t, user, lang] = await Promise.all([getTx(), member(), getLang()]);
  if (str(data, "confirm").toLowerCase() !== user.email) return { error: t("Escreve o teu email para confirmar.", "Type your email to confirm.") };
  for (const table of ["favorites", "addresses", "tokens", "sessions"]) await run(`DELETE FROM ${table} WHERE user_id=?`, [user.id]);
  await run("DELETE FROM subscribers WHERE email=?", [user.email]);
  await run("UPDATE orders SET user_id=NULL WHERE user_id=?", [user.id]);
  await run("UPDATE carts SET email=NULL WHERE email=?", [user.email]);
  await run("DELETE FROM users WHERE id=?", [user.id]);
  await endSession("user");
  redirect(href(lang, "/"));
}

export async function unsubscribe(_: FormState, data: FormData): Promise<FormState> {
  const t = await getTx();
  const token = str(data, "token");
  const row = token && (await getDb()) ? await one("DELETE FROM subscribers WHERE token=? RETURNING email,topic", [token]) : undefined;
  if (row?.topic === "members") await run("UPDATE users SET notify=0 WHERE email=?", [row.email]);
  return { ok: t("Já não recebes estes avisos.", "You won’t get these notices any more.") };
}
