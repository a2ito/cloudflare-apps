import { useShared } from "@void/react";
import type { ReactNode } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import type { Shell } from "@/lib/shell";

/**
 * 全画面共通の枠。ページの中ではなく layout に置くので、クライアント遷移でも作り直されず、
 * サイドバーの開閉・スクロール・テーマの状態が保たれる。shell は middleware/shell.ts が載せる
 */
export default function LangLayout({ children }: { children: ReactNode }) {
  const shared = useShared<{ shell: Shell } | undefined>();
  // shared が無いのは知らない言語（loader が 404 にする）。枠なしでそのまま描く
  if (!shared) return <>{children}</>;
  return <AdminLayout shell={shared.shell}>{children}</AdminLayout>;
}
