import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import { voidPlugin } from "void";
import { voidReact } from "@void/react/plugin";

export default defineConfig({
  resolve: {
    // "@/..." を src/ に解決する（tsconfig の paths と同じ）
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  // 画像の配信元（R2 のカスタムドメイン）。Build variables の NEXT_PUBLIC_IMAGES_BASE_URL をそのまま使い、
  // クライアントとサーバのコードの `process.env.NEXT_PUBLIC_IMAGES_BASE_URL`（src/lib/image-url.ts）に埋め込む。
  // 実行時の環境変数では差し替わらないので、変えたら再ビルドが要る。
  // Void の env.ts（VITE_ 接頭辞）に移さないのは、Build variables の名前を変えずに済ませるため。
  // 公開される URL で、秘密ではない。未設定なら空文字にして、/api/images（Worker 経由）へ落とす
  define: {
    "process.env.NEXT_PUBLIC_IMAGES_BASE_URL": JSON.stringify(
      process.env.NEXT_PUBLIC_IMAGES_BASE_URL ?? "",
    ),
  },
  plugins: [voidPlugin(), voidReact(), tailwindcss()],
});
