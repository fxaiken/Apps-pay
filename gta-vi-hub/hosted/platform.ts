import { go, setEntity } from "./router";
export const HOSTED: boolean = true;
export const openEntity = (id: string) => setEntity(id);
export const closeEntity = () => setEntity("", true);
export const resetDepth = () => {};
export const replaceUrl = (path: string) => go(path, true);
export async function saveFile(name: string, text: string) {
  const d = await window.claude?.use("downloads");
  if (!d) throw new Error("indisponível");
  await d.save({ filename: name, data: text });
}
