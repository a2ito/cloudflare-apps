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
  // 画像の配信 URL（NEXT_PUBLIC_IMAGES_BASE_URL）は、ブラウザでも組み立てるので build のときにコードへ埋め込む。
  // 旧版（vinext）と同じ名前の Build variable をそのまま読むため、NEXT_PUBLIC_ も公開する接頭辞に加える
  envPrefix: ["VITE_", "NEXT_PUBLIC_"],
  plugins: [voidPlugin(), voidReact(), tailwindcss()],
});
