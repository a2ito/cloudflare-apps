/** build のときにコードへ埋め込む環境変数（vite.config.ts の envPrefix）。未設定なら undefined */
interface ImportMetaEnv {
  readonly NEXT_PUBLIC_IMAGES_BASE_URL?: string;
}
