import { useForm } from "@void/react";
import { LastRoomLink } from "@/components/last-room-link";
import { useHydrated } from "@/lib/use-hydrated";

export default function TopPage() {
  // ハイドレーション前に送ると標準の GET 送信になるので、それまでは送れなくする
  const hydrated = useHydrated();
  const form = useForm("/?create", {}, { throwOnError: false });

  return (
    <main className="space-y-6">
      <h1 className="text-center text-3xl font-bold">Planning Poker</h1>

      <div className="rounded-xl bg-white p-6 text-center shadow">
        <form action={form.post}>
          <button
            type="submit"
            disabled={!hydrated || form.pending}
            className="rounded-lg bg-blue-600 px-6 py-3 text-white transition hover:bg-blue-700 disabled:opacity-50"
          >
            新しいルームを作る
          </button>
          {form.error && (
            <p role="alert" className="mt-3 text-sm text-red-600">
              {form.error.message}
            </p>
          )}
        </form>

        <LastRoomLink />
      </div>
    </main>
  );
}
