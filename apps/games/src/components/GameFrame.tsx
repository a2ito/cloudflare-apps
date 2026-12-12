import type { ReactNode } from "react";

/** ゲーム一覧へ戻るリンク付きの枠 */
export function GameFrame({ children }: { children: ReactNode }) {
  return (
    <main className="px-4 py-6">
      {/* ゲームごとに CSS が違い、どのみちフルリロードになるため <a> で戻る */}
      <a
        href="/"
        className="mb-4 inline-block text-sm opacity-70 hover:opacity-100"
      >
        ← ゲーム一覧
      </a>
      {children}
    </main>
  );
}
