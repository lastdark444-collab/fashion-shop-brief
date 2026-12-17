import { route } from "@/server/http/route";
import { getCurrentUser } from "@/server/http/session";

/** Текущий пользователь или null для гостя. */
export const GET = route(async () => ({ user: await getCurrentUser() }));
