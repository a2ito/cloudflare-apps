import type { ReactNode } from "react";
import { ServiceWorkerRegistrar } from "@/components/service-worker";

/**
 * 全ページ共通の枠。<html> / <head> / <body> は Void が描き、中身は void.config.ts の head と
 * src/middleware/game-head.ts が決める。CSS はゲームごとに違うので、各ゲームの layout.tsx で読み込む
 * （トップページとゲーム、ゲーム同士は <a> でフルリロードして行き来するため、CSS は混ざらない）。
 */
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <ServiceWorkerRegistrar />
    </>
  );
}
