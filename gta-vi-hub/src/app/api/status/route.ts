import { aiEnabled } from "@/server/assistant";
import { currentUser, hasAdmin } from "@/server/auth";
import { handler, json } from "@/server/http";

export const dynamic = "force-dynamic";
export const GET = handler(async () => json({ user: await currentUser(), ai: aiEnabled(), adminSetup: !hasAdmin() && !!process.env.ADMIN_SETUP_TOKEN }));
