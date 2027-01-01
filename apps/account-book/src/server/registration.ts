import { and, eq, sql } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import { users } from "@/db/schema";

/** その id の登録が、いまもそのメールアドレスのものとして残っているか（大文字小文字は区別しない） */
export async function isRegisteredUser(
  db: DrizzleD1Database,
  uid: string,
  email: string,
): Promise<boolean> {
  const count = await db.$count(
    users,
    and(
      eq(users.id, uid),
      sql`lower(${users.email}) = ${email.trim().toLowerCase()}`,
    ),
  );
  return count > 0;
}
