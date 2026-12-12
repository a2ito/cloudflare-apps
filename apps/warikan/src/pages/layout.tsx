import { Link } from "@void/react";
import type { ReactNode } from "react";
import { ServiceWorkerRegistrar } from "@/components/service-worker";
import "./globals.css";

/** 全ページ共通の枠。<html> / <head> は Void が描き、head の中身は src/lib/head.ts が決める */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="min-h-dvh flex flex-col">
        <header className="border-b border-black/5 bg-white/80 backdrop-blur sticky top-0 z-10">
          <div className="mx-auto max-w-3xl px-4 h-14 flex items-center">
            <Link
              href="/"
              className="flex items-center gap-2 font-bold text-lg"
            >
              <span className="inline-grid place-items-center w-7 h-7 rounded-lg bg-emerald-500 text-white text-sm">
                W
              </span>
              <span>warikan</span>
            </Link>
          </div>
        </header>
        <main className="flex-1 mx-auto w-full max-w-3xl px-4 py-6">
          {children}
        </main>
        <footer className="mx-auto w-full max-w-3xl px-4 py-8 text-center text-xs text-black/40">
          warikan — みんなで割り勘
        </footer>
      </div>
      <ServiceWorkerRegistrar />
    </>
  );
}
