import { Link, useShared } from "@void/react";
import type { ReactNode } from "react";
import { ServiceWorkerRegister } from "@/components/service-worker";
import { ThemeToggle } from "@/components/theme-toggle";
import type { SharedData } from "@/server/shared";
import "./globals.css";

function Header({ user }: { user: SharedData["user"] }) {
  return (
    <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="text-lg font-bold tracking-tight">
          🛒 最安値メモ
        </Link>
        <nav className="flex items-center gap-3 text-sm">
          {user && (
            <>
              <Link
                href="/products/new"
                className="font-medium text-emerald-700 hover:underline dark:text-emerald-400"
              >
                商品追加
              </Link>
              <Link href="/categories" className="font-medium hover:underline">
                カテゴリ
              </Link>
              {/* Cookie を消してリダイレクトさせたいので、Void のフォームではなく素の form で送る */}
              <form
                method="post"
                action="/api/logout"
                className="flex items-center gap-2"
              >
                {user.image && (
                  <img
                    src={user.image}
                    alt=""
                    className="h-7 w-7 rounded-full"
                    referrerPolicy="no-referrer"
                  />
                )}
                <button type="submit" className="text-zinc-500 hover:underline">
                  ログアウト
                </button>
              </form>
            </>
          )}
          <ThemeToggle />
        </nav>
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
      <main className="mx-auto max-w-4xl px-4 py-6">{children}</main>
      <ServiceWorkerRegister />
    </>
  );
}
