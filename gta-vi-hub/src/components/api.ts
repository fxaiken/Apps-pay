"use client";
import { useApp } from "./app-context";
export class ApiError extends Error { constructor(public code: string) { super(code); } }
export async function api<T = { ok: true }>(url: string, data?: unknown): Promise<T> {
  let r: Response;
  try { r = await fetch(url, data === undefined ? undefined : data instanceof Blob ? { method: "POST", body: data } : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }); }
  catch { throw new ApiError("offline"); }
  const j = (await r.json().catch(() => ({ error: "server" }))) as T & { error?: string };
  if (!r.ok) throw new ApiError(j.error ?? "server");
  return j;
}
export function useErr() {
  const { L } = useApp();
  return (e: unknown) => {
    const m: Record<string, string> = {
      offline: L("Sem ligação. Tenta quando tiveres internet.", "No connection. Try again when online.", "Sin conexión. Inténtalo cuando tengas internet."),
      login_required: L("Entra na tua conta primeiro.", "Sign in first.", "Inicia sesión primero."),
      bad_login: L("Email ou palavra-passe errados.", "Wrong email or password.", "Correo o contraseña incorrectos."),
      email_taken: L("Já existe uma conta com este email.", "An account with this email already exists.", "Ya existe una cuenta con este correo."),
      invalid: L("Confirma os campos preenchidos.", "Check the fields you filled in.", "Revisa los campos."),
      rate_limited: L("Muitos pedidos seguidos. Espera um pouco.", "Too many requests. Wait a moment.", "Demasiadas solicitudes. Espera un poco."),
      daily_limit: L("Atingiste o limite diário da IA. A pesquisa local continua a funcionar.", "Daily AI limit reached. Local answers still work.", "Límite diario de IA alcanzado. Las respuestas locales siguen funcionando."),
      bad_token: L("Código inválido ou expirado.", "Invalid or expired code.", "Código no válido o caducado."),
      bad_image: L("Usa uma imagem PNG, JPG ou WebP.", "Use a PNG, JPG or WebP image.", "Usa una imagen PNG, JPG o WebP."),
      too_large: L("O ficheiro é demasiado grande.", "The file is too large.", "El archivo es demasiado grande."),
      own_post: L("Não podes votar na tua publicação.", "You cannot vote on your own post.", "No puedes votar tu publicación."),
      last_admin: L("És o único administrador. Nomeia outro antes de apagar a conta.", "You are the only admin. Appoint another before deleting the account.", "Eres el único administrador. Nombra a otro antes de borrar la cuenta."),
      forbidden: L("Não tens permissão para isto.", "You do not have permission.", "No tienes permiso."), bad_origin: L("Pedido recusado: o endereço da app não coincide com o configurado no servidor.", "Request refused: the app address does not match the server setting.", "Solicitud rechazada: la dirección no coincide con la del servidor."),
      not_found: L("Já não existe.", "No longer exists.", "Ya no existe."), self: L("Não podes alterar a tua própria função.", "You cannot change your own role.", "No puedes cambiar tu propio rol."),
    };
    return m[e instanceof ApiError ? e.code : ""] ?? L("Algo falhou no servidor. Tenta de novo.", "Something failed on the server. Try again.", "Algo falló en el servidor. Inténtalo de nuevo.");
  };
}
