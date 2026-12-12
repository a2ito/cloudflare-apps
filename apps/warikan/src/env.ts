import { defineEnv, string } from "void/env";

/**
 * Worker の secret の宣言。Void はこの定義で .env（手元）の値を確かめ、
 * デプロイ時には本番の Worker にこれらの secret が入っているかを確かめる（無ければ止まる）。
 * 手元の値は .env に書く（.env は git に入れない）。本番の値は Terraform が入れる（terraform/config_apps.tf）。
 * ログインするのは管理画面（/admin）だけ。ただし、どれか欠けると Worker 全体が起動しない（グループの画面も止まる）。
 *
 * ここに書くのは secret だけ。Void は「ここで宣言した値は secret でなければならず、平文の vars は不可」
 * としているため、平文の設定（BETTER_AUTH_URL）は void.config.ts の cloudflare.vars に置き、ここには書かない。
 * アプリは値を void/env ではなく cloudflare:workers の env から読む（src/lib/cloudflare.ts）。
 */
export default defineEnv({
  /** 生成: openssl rand -base64 32 */
  AUTH_SECRET: string(),
  /** Google Cloud Console > APIs & Services > Credentials > OAuth 2.0 Client ID */
  AUTH_GOOGLE_ID: string(),
  AUTH_GOOGLE_SECRET: string(),
  /** 管理画面にログインを許可する Google アカウント（カンマ区切り） */
  ALLOWED_EMAILS: string(),
});
