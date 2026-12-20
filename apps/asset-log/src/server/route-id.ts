import { parseRouteId } from "@/lib/ids";
import type { HandlerContext } from "@/server/session";

/** URL の /accounts/[id] の id。数字でなければ null */
export function accountIdOf(c: HandlerContext): number | null {
  return parseRouteId(c.req.param("id"));
}
