import { redirect } from "next/navigation";
import { href } from "@/lib/store/i18n";
import { getLang } from "@/lib/store/request";

export default async function AccountPage() {
  redirect(href(await getLang(), "/account/orders"));
}
