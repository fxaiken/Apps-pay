"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function Uploader() {
  const router = useRouter();
  const [state, setState] = useState("");
  async function upload(files: FileList | null) {
    const failed: string[] = [];
    for (const [i, file] of [...(files ?? [])].entries()) {
      setState(`A carregar ${i + 1} de ${files?.length}…`);
      const body = new FormData();
      body.set("file", file);
      const res = await fetch("/api/admin/media", { method: "POST", body }).catch(() => null);
      if (!res?.ok) failed.push(file.name);
    }
    setState(failed.length ? `Não foi possível carregar: ${failed.join(", ")}` : "Carregado.");
    router.refresh();
  }
  return <label className="box block"><span className="font-semibold">Carregar imagens</span><input type="file" accept="image/*" multiple onChange={(e) => void upload(e.target.files)} className="mt-2 block" /><span role="status">{state}</span></label>;
}
