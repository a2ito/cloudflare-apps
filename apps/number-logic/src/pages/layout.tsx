import type { ReactNode } from "react";
import "./globals.css";

/** 全ページ共通の枠。<html> / <head> は Void が描き、head の中身は void.config.ts の head が決める */
export default function Layout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
