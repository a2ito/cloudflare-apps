import type { Props } from "./login.server";

export default function AdminLoginPage({ message }: Props) {
  return (
    <section className="mx-auto mt-10 max-w-sm space-y-6 bg-white rounded-2xl shadow-sm border border-black/5 p-8 text-center">
      <div className="space-y-1">
        <h1 className="text-xl font-bold">管理画面</h1>
        <p className="text-sm text-black/50">
          許可された Google アカウントでログインしてください
        </p>
      </div>
      {message && (
        <p
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-600"
        >
          {message}
        </p>
      )}
      {/* Google の認可画面へ外部リダイレクトするので、Void のフォームではなく素の form で送る */}
      <form method="post" action="/api/login/google">
        <button
          type="submit"
          className="w-full rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-semibold px-4 py-2.5 transition-colors"
        >
          Google でログイン
        </button>
      </form>
    </section>
  );
}
