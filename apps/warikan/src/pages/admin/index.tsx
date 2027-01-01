import { Link } from "@void/react";
import { AdminHeader } from "@/components/admin-header";
import { formatDateTime } from "@/lib/admin-summary";
import { formatAmount } from "@/lib/currency";
import type { Props } from "./index.server";

export default function AdminPage({
  email,
  rows,
  total,
  page,
  pageCount,
}: Props) {
  return (
    <div className="space-y-6">
      <AdminHeader email={email} />

      <section className="bg-white rounded-2xl shadow-sm border border-black/5 p-5">
        <h2 className="font-semibold mb-3">グループ（{total} 件）</h2>
        {rows.length === 0 ? (
          <p className="text-sm text-black/40">グループはまだありません。</p>
        ) : (
          <ul className="space-y-2">
            {rows.map((g) => (
              <li key={g.id}>
                <Link
                  href={`/admin/g/${g.id}`}
                  className="block rounded-lg border border-black/5 px-3 py-2.5 hover:border-emerald-500/40 hover:bg-emerald-50/40 transition-colors"
                >
                  <div className="flex items-start gap-3">
                    <div className="min-w-0">
                      <div className="font-medium truncate">{g.name}</div>
                      <div className="text-xs text-black/50">
                        作成 {formatDateTime(g.createdAt)}
                        {g.lastExpenseAt &&
                          `・最終記録 ${formatDateTime(g.lastExpenseAt)}`}
                      </div>
                    </div>
                    <div className="ml-auto shrink-0 text-right">
                      <div className="font-bold">
                        {formatAmount(g.total, g.currency)}
                      </div>
                      <div className="text-xs text-black/50">
                        メンバー {g.memberCount} 人・立替 {g.expenseCount} 件
                      </div>
                      {g.unconvertedCount > 0 && (
                        <div className="text-xs text-amber-600">
                          レート未設定 {g.unconvertedCount} 件は合計外
                        </div>
                      )}
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {pageCount > 1 && (
          <nav className="mt-4 flex items-center justify-between text-sm">
            {page > 1 ? (
              <Link
                href={`/admin?page=${page - 1}`}
                className="text-emerald-700"
              >
                前へ
              </Link>
            ) : (
              <span />
            )}
            <span className="text-black/50">
              {page} / {pageCount} ページ
            </span>
            {page < pageCount ? (
              <Link
                href={`/admin?page=${page + 1}`}
                className="text-emerald-700"
              >
                次へ
              </Link>
            ) : (
              <span />
            )}
          </nav>
        )}
      </section>
    </div>
  );
}
