import type { ReactNode } from "react";
import { Header } from "@/components/Header";
import "./globals.css";

/** 全ページ共通の枠。<html> / <head> は Void が描き、head の中身は void.config.ts の head が決める */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen">
      <Header />
      <main className="main-content">{children}</main>
    </div>
  );
}
