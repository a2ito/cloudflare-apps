import { defineEnv, string } from "void/env";

/**
 * Worker の secret の宣言。Void はこの定義で .env（手元）の値を確かめ、
 * デプロイ時には本番の Worker にこれらの secret が入っているかを確かめる（無ければ止まる）。
 * 手元の値は .env に書く（.env は git に入れない）。本番の値は Terraform が入れる（terraform/config_apps.tf）。
 *
 * ここに書くのは secret だけ。平文の設定（ORIGIN）は void.config.ts の cloudflare.vars に置く。
 * アプリは値を void/env ではなく cloudflare:workers の env から読む（src/lib/cloudflare.ts）。
 * セッションの署名鍵は GOOGLE_CLIENT_SECRET から作る（専用の secret を足すと、
 * デプロイより先に Terraform で値を入れる順序が要るため）。作り直すと全員ログアウトになる。
 */
export default defineEnv({
  /** Google Cloud Console > APIs & Services > Credentials > OAuth 2.0 Client ID */
  GOOGLE_CLIENT_ID: string(),
  GOOGLE_CLIENT_SECRET: string(),
});
