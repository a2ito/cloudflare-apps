import { Link, useNavigation, useRouter, useShared } from "@void/react";
import type { ReactNode } from "react";
import { ErrorBanner } from "@/components/error-banner";
import { ServiceWorkerRegistrar } from "@/components/service-worker";
import { PageSkeleton } from "@/components/skeleton";
import { ThemeToggle } from "@/components/theme-toggle";
import { pendingSkeleton } from "@/lib/loading-view";
import type { SharedData } from "@/server/shared";
import "./globals.css";

function Header({ user }: { user: SharedData["user"] }) {
  return (
    <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="text-lg font-bold tracking-tight">
          🍶 さけログ
        </Link>
        <nav className="flex items-center gap-3 text-sm">
          <Link
            href="/guide"
            className="text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          >
            ガイド
          </Link>
          {user && (
            <>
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
  const navigation = useNavigation();
  const router = useRouter();
  // 別の画面へ移るあいだは、前の画面のまま固まって見えないよう、行き先の形の骨組みを出す
  const skeleton = pendingSkeleton(navigation, router.path);

  return (
    <>
      <Header user={shared?.user ?? null} />
      <main className="mx-auto max-w-4xl px-4 py-6">
        {skeleton ? <PageSkeleton kind={skeleton} /> : children}
      </main>
      <ServiceWorkerRegistrar />
      <ErrorBanner />
    </>
  );
}
