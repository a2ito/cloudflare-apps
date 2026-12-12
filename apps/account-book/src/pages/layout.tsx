import type { ReactNode } from "react";
import "./globals.css";

/** 全ページ共通の枠。<html> / <head> は Void が描き、head の中身は void.config.ts の head が決める */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // スマホ向けの画面なので、PC では中央の 1 列に収める
    <div className="mx-auto max-w-3xl">{children}</div>
  );
}
