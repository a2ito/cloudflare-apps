import { drizzle } from "drizzle-orm/d1";
import { getEnv } from "@/lib/cloudflare";

export async function getDb() {
  const env = await getEnv();
  return drizzle(env.DB);
}

export type Db = Awaited<ReturnType<typeof getDb>>;
