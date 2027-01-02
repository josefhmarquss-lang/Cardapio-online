import { json, route } from "@/lib/http";
import { logoutWaiter } from "@/lib/waiter-auth";

export const POST = route(async () => {
  await logoutWaiter();
  return json({ ok: true });
});
