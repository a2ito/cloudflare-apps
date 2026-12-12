import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { decodeCursor, listEntries } from "@/db/queries";
import { PAGE_SIZE } from "@/lib/limits";
import { requireUser } from "@/server/session";
import { toCardView } from "@/server/views";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  // ミドルウェアが先に /login へ送るので、ここに来ない。来たときも日記は渡さない
  if (!user) return c.redirect("/login");

  const cursor = decodeCursor(c.req.query("before"));
  const { entries, next } = await listEntries(await getDb(), user.id, {
    before: cursor,
    limit: PAGE_SIZE,
  });
  return {
    entries: entries.map(toCardView),
    next,
    // 続きのページか（空のときの文言を変える）
    hasCursor: cursor !== null,
  };
});
