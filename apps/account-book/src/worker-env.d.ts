/**
 * Worker のバインディングと環境変数。void.config.ts と src/env.ts で宣言したものと揃える。
 * cloudflare:workers の env は Cloudflare.Env 型なので、そこに足す（wrangler の型生成と同じ形）。
 * DB は Void が宣言するので、ここには書かない。
 */
declare namespace Cloudflare {
  interface Env {
    // var（void.config.ts の cloudflare.vars）
    ORIGIN: string;
    // R2（void.config.ts の cloudflare.r2_buckets）。レシート画像
    RECEIPTS_BUCKET: R2Bucket;
    // secret（src/env.ts）
    GOOGLE_CLIENT_ID: string;
    GOOGLE_CLIENT_SECRET: string;
  }
}

/** cloudflare:workers の env と同じ型をグローバルの Env として使う */
type Env = Cloudflare.Env;
