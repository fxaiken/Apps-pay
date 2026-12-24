/* eslint-disable @next/next/no-img-element -- miniaturas já otimizadas, só vistas no painel */
import { ActionForm } from "@/components/site/form";
import { Uploader } from "@/components/admin/uploader";
import { requireStaff } from "@/lib/store/auth";
import { rows } from "@/lib/store/db";
import { deleteMedia } from "../../actions";

export default async function MediaPage() {
  await requireStaff("content");
  const list = await rows("SELECT id,name,w,h FROM media ORDER BY created_at DESC LIMIT 300");
  return (
    <><h1>Fotografias</h1><p className="quiet my-3 max-w-2xl">As imagens são convertidas para WebP e perdem os dados de localização. Máximo 4 MB cada. Podes também carregá-las diretamente no artigo, na coleção ou no episódio.</p>
      <Uploader />
      {!list.length ? <p className="box mt-5">Ainda não carregaste imagens.</p> : <ul className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-6">{list.map((m) => <li key={String(m.id)} className="min-w-0"><img src={`/media/${m.id}`} alt="" loading="lazy" className="aspect-square w-full bg-[#e8e5dd] object-contain" /><p className="mt-1 truncate text-sm">{String(m.name)}</p><p className="quiet text-sm break-all">/media/{String(m.id)}<br />{Number(m.w)} × {Number(m.h)}</p><ActionForm action={deleteMedia} submit="Apagar" ghost confirm="Apagar esta imagem?"><input type="hidden" name="id" value={String(m.id)} /></ActionForm></li>)}</ul>}</>
  );
}
