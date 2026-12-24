import { getStaff } from "@/lib/store/auth";
import { BadImage, storeImage } from "@/lib/store/media";
import { sameOrigin } from "@/lib/store/request";

export async function POST(request: Request) {
  const staff = await getStaff();
  if (!staff?.perms.includes("content") || !(await sameOrigin())) return Response.json({ error: "Sem permissão." }, { status: 403 });
  const file = (await request.formData()).get("file");
  if (!(file instanceof File)) return Response.json({ error: "Falta o ficheiro." }, { status: 400 });
  try {
    return Response.json({ src: await storeImage(file) });
  } catch (error) {
    if (error instanceof BadImage) return Response.json({ error: error.message }, { status: 422 });
    throw error;
  }
}
