/**
 * Worker のバインディングと環境変数。void.config.ts と src/env.ts で宣言したものと揃える。
 * cloudflare:workers の env は Cloudflare.Env 型なので、そこに足す（wrangler の型生成と同じ形）。
 * DB は Void が宣言するので、ここには書かない（IMAGES_BUCKET は Void の管轄外なので書く）。
 */
declare namespace Cloudflare {
  interface Env {
    // R2（void.config.ts の cloudflare.r2_buckets）。商品の画像
    IMAGES_BUCKET: R2Bucket;
    // var（void.config.ts の cloudflare.vars）
    BETTER_AUTH_URL: string;
    // secret（src/env.ts）
    AUTH_SECRET: string;
    AUTH_GOOGLE_ID: string;
    AUTH_GOOGLE_SECRET: string;
    ALLOWED_EMAILS: string;
  }
}

/** cloudflare:workers の env と同じ型をグローバルの Env として使う */
type Env = Cloudflare.Env;
