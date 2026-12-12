/**
 * Worker の env（バインディング）を返す。
 *
 * `cloudflare:workers` は workerd の中でしか解決できない。テストでは vitest.config.mts の
 * alias で src/test/cloudflare-workers.ts に差し替わり、触ると投げる env が返る。
 *
 * .tsx から辿れるモジュールにこのファイルを入れない。ブラウザ用のバンドルに混ざると、
 * 開発サーバでその画面の JavaScript が読み込めなくなる。
 */
export async function getEnv(): Promise<Env> {
  const { env } = await import("cloudflare:workers");
  return env as Env;
}

export { readEnvString, requireEnvString } from "@/lib/env-string";
