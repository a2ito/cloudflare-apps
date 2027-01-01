/**
 * Worker のバインディング。void.config.ts の cloudflare.d1_databases で宣言した D1 と揃える。
 * cloudflare:workers の env は Cloudflare.Env 型なので、そこに足す（wrangler の型生成と同じ形）。
 * 秘密や平文の設定は無い。
 */
declare namespace Cloudflare {
  interface Env {
    // ルームの作成の回数の上限（void.config.ts の cloudflare.ratelimits）
    CREATE_RATE_LIMITER: RateLimit;
    DB: D1Database;
  }
}

/** cloudflare:workers の env と同じ型をグローバルの Env として使う */
type Env = Cloudflare.Env;
