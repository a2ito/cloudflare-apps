import { Link, useShared } from "@void/react";
import type { ReactNode } from "react";
import type { SharedData } from "@/server/shared";
import "./globals.css";

function Header({ user }: { user: SharedData["user"] }) {
  return (
    <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mx-auto flex max-w-xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="text-lg font-bold tracking-tight">
          📈 資産ログ
        </Link>
        {user && (
          <div className="flex items-center gap-4 text-sm">
            <Link
              href="/accounts"
              className="text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-50"
            >
              口座
            </Link>
            <span className="hidden text-zinc-500 sm:inline">
              {user.name ?? user.email}
            </span>
            {/* Cookie を消してリダイレクトさせたいので、Void のフォームではなく素の form で送る */}
            <form method="post" action="/api/logout">
              <button
                type="submit"
                className="text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
              >
                ログアウト
              </button>
            </form>
          </div>
        )}
      </div>
    </header>
  );
}

/** 全ページ共通の枠。<html> / <head> は Void が描き、head の中身は void.config.ts の head が決める */
export default function RootLayout({ children }: { children: ReactNode }) {
  const shared = useShared<SharedData | undefined>();

  return (
    <>
      <Header user={shared?.user ?? null} />
      {children}
    </>
  );
}
