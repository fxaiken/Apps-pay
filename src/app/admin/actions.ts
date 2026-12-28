"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/site/form";
import { audit, checkPassword, endSession, hashPassword, newId, ownerId, PERMS, requireStaff, sameSecret, startSession } from "@/lib/store/auth";
import { allDocs, deleteDoc, moveDoc, saveDoc, stockKey } from "@/lib/store/content";
import { allow, getDb, one, run } from "@/lib/store/db";
import { mailReady, notifyTopic, sendMail } from "@/lib/store/mail";
import { EMAIL } from "@/lib/store/order";
import { getOrder, mailOrder, settlePayment, type OrderStatus } from "@/lib/store/orders";
import { clientIp } from "@/lib/store/request";
import { cleanDoc, isKind, SCHEMAS } from "@/lib/store/schema";

const str = (data: FormData, key: string, max = 300) => String(data.get(key) ?? "").trim().slice(0, max);

export async function staffLogin(_: FormState, data: FormData): Promise<FormState> {
  if (!(await getDb())) return { error: "Falta a base de dados. Define DATABASE_URL." };
  const email = str(data, "email").toLowerCase();
  if (!(await allow(`staff:${await clientIp()}`, 10, 900)) || !(await allow(`staff:${email}`, 10, 900))) return { error: "Demasiadas tentativas. Espera um quarto de hora." };
  const password = String(data.get("password") ?? "").slice(0, 200);
  const owner = ownerId();
  if (owner && sameSecret(email, (process.env.ADMIN_EMAIL ?? "").toLowerCase()) && sameSecret(password, process.env.ADMIN_PASSWORD ?? "")) {
    await startSession("staff", owner);
    redirect("/admin");
  }
  const row = await one("SELECT id,password FROM staff WHERE email=? AND active=1", [email]);
  if (!(await checkPassword(password, row?.password as string | null)) || !row) return { error: "Email ou senha errados." };
  await startSession("staff", String(row.id));
  redirect("/admin");
}

export async function staffLogout(): Promise<void> {
  await endSession("staff");
  redirect("/admin/login");
}

export async function saveContent(kind: string, original: string, id: string, json: string): Promise<{ errors: string[] }> {
  if (!isKind(kind)) return { errors: ["Tipo desconhecido."] };
  const staff = await requireStaff(SCHEMAS[kind].perm);
  const { doc, errors } = cleanDoc(kind, id, JSON.parse(json));
  const docs = await allDocs();
  if (id !== original && docs[kind].some((d) => d.id === id)) errors.push("Já existe outro com este endereço.");
  if (kind === "product") {
    const skus = new Set((doc as { variants?: { sku: string }[] }).variants?.map((v) => v.sku));
    if (docs.product.some((p) => p.id !== original && p.id !== id && p.variants.some((v) => skus.has(v.sku)))) errors.push("Já há outro artigo com um destes SKU.");
  }
  if (errors.length) return { errors };
  // O endereço só se escolhe ao criar; depois, mudá-lo partiria links e ligações entre conteúdos.
  if (original && original !== id) return { errors: ["O endereço não pode mudar depois de criado."] };
  await saveDoc(kind, doc);
  await audit(staff, `Guardou ${SCHEMAS[kind].one} ${id}`);
  revalidatePath("/", "layout");
  return { errors: [] };
}

export async function removeContent(_: FormState, data: FormData): Promise<FormState> {
  const kind = str(data, "kind");
  if (!isKind(kind) || kind === "settings") return { error: "Não se pode apagar." };
  const staff = await requireStaff(SCHEMAS[kind].perm);
  const id = str(data, "id");
  await deleteDoc(kind, id);
  await audit(staff, `Apagou ${SCHEMAS[kind].one} ${id}`);
  revalidatePath("/", "layout");
  redirect(`/admin/content/${kind}`);
}

export async function moveContent(data: FormData): Promise<void> {
  const kind = str(data, "kind");
  if (!isKind(kind)) return;
  await requireStaff(SCHEMAS[kind].perm);
  await moveDoc(kind, str(data, "id"), data.get("step") === "-1" ? -1 : 1);
  revalidatePath("/", "layout");
}

export async function saveStock(_: FormState, data: FormData): Promise<FormState> {
  const staff = await requireStaff("content");
  let changes = 0;
  for (const [name, value] of data) {
    if (!name.startsWith("q:")) continue;
    const key = name.slice(2);
    const next = String(value).trim();
    // Só se escreve o que foi alterado, para não apagar vendas feitas entretanto.
    if (next === String(data.get(`was:${key}`) ?? "")) continue;
    if (next === "") await run("DELETE FROM stock WHERE key=?", [key]);
    else {
      const qty = Number(next);
      if (!Number.isInteger(qty) || qty < 0 || qty > 1_000_000) return { error: `Quantidade inválida em ${key}.` };
      await run("INSERT INTO stock VALUES(?,?) ON CONFLICT(key) DO UPDATE SET qty=excluded.qty", [key, qty]);
    }
    changes++;
  }
  if (changes) await audit(staff, `Alterou o stock de ${changes} linha(s)`);
  revalidatePath("/", "layout");
  return { ok: changes ? `Guardado: ${changes}.` : "Nada mudou." };
}

const STATUSES: OrderStatus[] = ["new", "preparing", "shipped", "delivered", "cancelled"];

export async function updateOrder(_: FormState, data: FormData): Promise<FormState> {
  const staff = await requireStaff("orders");
  const order = await getOrder(str(data, "id"));
  const status = str(data, "status") as OrderStatus;
  if (!order || !STATUSES.includes(status)) return { error: "Encomenda ou estado inválido." };
  const now = new Date().toISOString();
  const tracking = str(data, "tracking", 400);
  await run("UPDATE orders SET status=?, tracking=?, updated_at=? WHERE id=?", [status, tracking, now, order.id]);
  // Uma encomenda por pagar só tem stock reservado: cancelar liberta-o, sem o contar duas vezes.
  if (status === "cancelled" && order.payment === "pending") await settlePayment(order.id, "failed");
  else if (status === "cancelled" && order.status !== "cancelled" && data.get("restock") === "on") for (const i of order.data.items) await run("UPDATE stock SET qty=qty+? WHERE key=?", [i.qty, stockKey(i.sku, i.size)]);
  if (status !== order.status && (status === "shipped" || status === "delivered")) await mailOrder({ ...order, tracking, status }, status);
  await audit(staff, `Encomenda ${order.id}: ${status}`);
  revalidatePath("/admin", "layout");
  return { ok: "Guardado." };
}

export async function updatePayment(_: FormState, data: FormData): Promise<FormState> {
  const staff = await requireStaff("orders");
  const order = await getOrder(str(data, "id"));
  const to = str(data, "payment");
  if (!order || !["paid", "refunded"].includes(to)) return { error: "Pedido inválido." };
  if (to === "refunded") await run("UPDATE orders SET payment='refunded', updated_at=? WHERE id=? AND payment='paid'", [new Date().toISOString(), order.id]);
  else {
    await run("UPDATE orders SET payment='pending' WHERE id=? AND payment='mismatch'", [order.id]);
    await settlePayment(order.id, "paid");
  }
  await audit(staff, `Encomenda ${order.id}: pagamento marcado como ${to}`);
  revalidatePath("/admin", "layout");
  return { ok: "Guardado." };
}

export async function updateReturn(_: FormState, data: FormData): Promise<FormState> {
  const staff = await requireStaff("orders");
  const status = str(data, "status");
  if (!["requested", "approved", "rejected", "completed"].includes(status)) return { error: "Estado inválido." };
  await run("UPDATE returns SET status=?, note=? WHERE id=?", [status, str(data, "note", 1000), str(data, "id")]);
  await audit(staff, `Devolução ${str(data, "id")}: ${status}`);
  revalidatePath("/admin", "layout");
  return { ok: "Guardado." };
}

export async function updateReview(_: FormState, data: FormData): Promise<FormState> {
  const staff = await requireStaff("content");
  const status = str(data, "status");
  if (!["approved", "rejected", "pending"].includes(status)) return { error: "Estado inválido." };
  await run("UPDATE reviews SET status=? WHERE id=?", [status, str(data, "id")]);
  await audit(staff, `Avaliação ${str(data, "id")}: ${status}`);
  revalidatePath("/", "layout");
  return { ok: "Guardado." };
}

export async function answerMessage(_: FormState, data: FormData): Promise<FormState> {
  const staff = await requireStaff("customers");
  const row = await one("SELECT * FROM messages WHERE id=?", [str(data, "id")]);
  if (!row) return { error: "Mensagem não encontrada." };
  const body = str(data, "body", 5000);
  if (body) {
    if (!mailReady()) return { error: "O serviço de email não está ligado. Responde pelo teu email." };
    const sent = await sendMail([{ to: String(row.email), subject: "NIGHTRAID: resposta à tua mensagem", text: `${body}\n\n— ${String(row.body).slice(0, 500)}` }]);
    if (!sent.length) return { error: "O email não foi aceite. Tenta de novo." };
  }
  await run("UPDATE messages SET status='closed' WHERE id=?", [row.id]);
  await audit(staff, `Fechou a mensagem ${row.id}`);
  revalidatePath("/admin", "layout");
  return { ok: body ? "Enviado." : "Fechada." };
}

export async function sendNotice(_: FormState, data: FormData): Promise<FormState> {
  const staff = await requireStaff("marketing");
  if (!mailReady()) return { error: "O serviço de email não está ligado (BREVO_API_KEY (ou RESEND_API_KEY) e MAIL_FROM)." };
  const topic = str(data, "topic");
  const path = str(data, "path");
  const subject = { pt: str(data, "subjectPt"), en: str(data, "subjectEn") || str(data, "subjectPt") };
  const text = { pt: str(data, "textPt", 5000), en: str(data, "textEn", 5000) || str(data, "textPt", 5000) };
  if (!subject.pt || !text.pt || !/^\/(?!\/)/.test(path)) return { error: "Falta o assunto, o texto ou um link interno (começa por /)." };
  const { total, sent } = await notifyTopic(topic, subject, text, path);
  await audit(staff, `Enviou aviso "${subject.pt}" a ${sent} de ${total} (${topic})`);
  revalidatePath("/admin", "layout");
  return sent === total ? { ok: `Enviado a ${sent}.` } : { error: `Enviado a ${sent} de ${total}. O serviço de email recusou os restantes.` };
}

export async function saveMember(_: FormState, data: FormData): Promise<FormState> {
  const staff = await requireStaff("team");
  const email = str(data, "email").toLowerCase();
  const password = String(data.get("password") ?? "").slice(0, 200);
  const perms = PERMS.filter((p) => data.getAll("perm").includes(p));
  // Ninguém pode dar uma permissão que não tem.
  if (perms.some((p) => !staff.perms.includes(p))) return { error: "Não podes dar permissões que não tens." };
  const id = str(data, "id");
  if (id === staff.id) return { error: "Não podes mudar o teu próprio acesso." };
  if (id) {
    const current = await one("SELECT perms FROM staff WHERE id=?", [id]);
    if (!current || (JSON.parse(String(current.perms)) as string[]).some((p) => !staff.perms.some((own) => own === p))) return { error: "Esta pessoa tem mais permissões do que tu." };
    if (password && password.length < 12) return { error: "A senha precisa de 12 caracteres ou mais." };
    await run("UPDATE staff SET perms=?, active=? WHERE id=?", [JSON.stringify(perms), data.get("active") === "on" ? 1 : 0, id]);
    if (password) await run("UPDATE staff SET password=? WHERE id=?", [await hashPassword(password), id]);
    await run("DELETE FROM sessions WHERE user_id=? AND realm='staff'", [id]);
  } else {
    if (!EMAIL.test(email) || password.length < 12) return { error: "Falta um email válido ou uma senha com 12 caracteres ou mais." };
    const created = await run("INSERT OR IGNORE INTO staff VALUES(?,?,?,?,?,1,?)", [newId(), email, str(data, "name", 80), await hashPassword(password), JSON.stringify(perms), new Date().toISOString()]);
    if (!created) return { error: "Já existe alguém com este email." };
  }
  await audit(staff, `Equipa: ${id || email}`);
  revalidatePath("/admin", "layout");
  return { ok: "Guardado." };
}

export async function deleteMedia(_: FormState, data: FormData): Promise<FormState> {
  const staff = await requireStaff("content");
  const id = str(data, "id");
  const src = `/media/${id}`;
  if (JSON.stringify(await allDocs()).includes(src) || (await one("SELECT 1 FROM reviews WHERE photos LIKE ?", [`%${src}%`]))) return { error: "Está a ser usada no site." };
  await run("DELETE FROM media WHERE id=?", [id]);
  await audit(staff, `Apagou a imagem ${id}`);
  revalidatePath("/admin", "layout");
  return {};
}

