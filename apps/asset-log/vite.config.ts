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
  plugins: [voidPlugin(), voidReact(), tailwindcss()],
});
