import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { drizzle } from "drizzle-orm/d1";
import { convertV4MiniflareOptions, Miniflare } from "miniflare";
import * as schema from "@/db/schema";

/**
 * テスト用に本物の D1 / R2（Miniflare 上の workerd）を立てる。
 * src/db/migrations/ 配下のマイグレーション SQL をそのまま適用するので本番とスキーマがずれない。
 */
export async function createTestEnv() {
  // Miniflare 5 は wrangler 設定風の新スキーマになったため、簡潔な v4 形式から変換して渡す
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      modules: true,
      script: "export default { fetch() { return new Response('ok'); } }",
      d1Databases: { DB: "todo-test" },
      r2Buckets: ["ATTACHMENTS_BUCKET"],
    }),
  );

  const d1 = await mf.getD1Database("DB");
  // miniflare の型は生成した Env の型と別物なので、Env の R2Bucket として扱う
  const bucket = (await mf.getR2Bucket(
    "ATTACHMENTS_BUCKET",
  )) as unknown as R2Bucket;
  await applyMigrations(d1);

  const env = { DB: d1, ATTACHMENTS_BUCKET: bucket } as unknown as Env;
  const db = drizzle(d1, { schema });

  return {
    env,
    db,
    d1,
    bucket,
    dispose: () => mf.dispose(),
    /** R2 に置いてあるキーの一覧 */
    async keys(): Promise<string[]> {
      return (await bucket.list()).objects.map((o) => o.key);
    },
    /** 全テーブルと R2 バケットを空にする（AUTOINCREMENT の連番もリセット） */
    async truncate() {
      const listed = await bucket.list();
      if (listed.objects.length > 0)
        await bucket.delete(listed.objects.map((o) => o.key));
      await d1.batch([
        d1.prepare("DELETE FROM attachments"),
        d1.prepare("DELETE FROM comments"),
        d1.prepare("DELETE FROM todos"),
        d1.prepare("DELETE FROM users"),
        d1.prepare("DELETE FROM sqlite_sequence"),
      ]);
    },
  };
}

export type TestEnv = Awaited<ReturnType<typeof createTestEnv>>;

async function applyMigrations(d1: D1Database): Promise<void> {
  const dir = join(process.cwd(), "src", "db", "migrations");
  const files = readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const file of files) {
    const sql = readFileSync(join(dir, file), "utf8");
    const statements = sql
      .split("--> statement-breakpoint")
      .map((s) => s.trim())
      .filter((s) => s !== "");
    await d1.batch(statements.map((s) => d1.prepare(s)));
  }
}
