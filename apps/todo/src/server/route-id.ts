import { parseRouteId } from "@/lib/todo-input";
import type { HandlerContext } from "@/server/session";

/** URL の /todos/[id] の id。数字でなければ null */
export function todoIdOf(c: HandlerContext): number | null {
  return parseRouteId(c.req.param("id"));
}
