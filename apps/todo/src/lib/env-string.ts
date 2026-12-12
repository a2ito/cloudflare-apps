/**
 * Worker の env から文字列の設定を読む純粋な関数。
 * cloudflare:workers を import しないので、テストや画面側のモジュールから辿られても困らない。
 */

/**
 * secret / var を読む。生成した Env の型に無いキーでも process.env をフォールバックにする。
 */
export function readEnvString(env: Env, name: string): string | undefined {
  const fromBinding = (env as unknown as Record<string, unknown>)[name];
  if (typeof fromBinding === "string" && fromBinding !== "") return fromBinding;
  const fromProcess = process.env[name];
  return fromProcess && fromProcess !== "" ? fromProcess : undefined;
}

export function requireEnvString(env: Env, name: string): string {
  const value = readEnvString(env, name);
  if (!value) throw new Error(`環境変数 ${name} が設定されていません`);
  return value;
}
