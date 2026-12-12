// ビルド済みのアプリを vite preview（workerd）で起動し、静的ファイルが返ることを確かめる。
// [lang] のページが /robots.txt などの 1 階層のパスを飲むと、Void は public/ を探さず 404 にする。
// この前提が Void の更新で崩れても気づけるようにする（npm run check:preview。先に npm run build）。
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const port = Number(process.env.CHECK_PORT ?? 3199);
const base = `http://localhost:${port}`;
const expectations = [
  ["/robots.txt", 200, "text/plain"],
  ["/sitemap.xml", 200, "application/xml"],
  ["/favicon.ico", 200, "image/"],
  ["/logo.png", 200, "image/png"],
  ["/ja", 200, "text/html"],
  ["/xx", 404, "text/html"],
];

const server = spawn(
  "npx",
  ["vite", "preview", "--port", String(port), "--strictPort"],
  { stdio: "ignore" },
);

const stop = () => {
  server.kill();
  spawn("pkill", ["-f", `workerd.*${port}`], { stdio: "ignore" });
};

const waitReady = async () => {
  for (let i = 0; i < 40; i++) {
    try {
      await fetch(base, { redirect: "manual" });
      return;
    } catch {
      await sleep(500);
    }
  }
  throw new Error(`vite preview が ${base} で起動しなかった`);
};

let failed = false;
try {
  await waitReady();
  for (const [path, status, type] of expectations) {
    const res = await fetch(base + path, { redirect: "manual" });
    const contentType = res.headers.get("content-type") ?? "";
    const ok = res.status === status && contentType.includes(type);
    if (!ok) failed = true;
    console.log(
      `${ok ? "ok  " : "FAIL"} ${path} -> ${res.status} ${contentType}`,
    );
  }
} catch (error) {
  failed = true;
  console.error(error);
} finally {
  stop();
}
process.exit(failed ? 1 : 0);
