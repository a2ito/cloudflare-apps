import { action, useRouter } from "@void/react";
import { useState, useSyncExternalStore } from "react";
import {
  clearStoredNames,
  readStoredName,
  saveStoredName,
  subscribeStoredNames,
} from "@/lib/stored-name";
import { MAX_NAME_LENGTH } from "@/lib/limits";
import { useHydrated } from "@/lib/use-hydrated";
import { voteOf } from "@/lib/votes";

type Props = {
  roomId: string;
  revealed?: boolean;
  roomVotes: Record<string, number | null>;
};

const CARDS = [1, 2, 3, 5, 8, 13, 21];

export function RoomForms({ roomId, revealed = false, roomVotes }: Props) {
  const router = useRouter();
  const hydrated = useHydrated();
  // 名前は localStorage に置くだけ（ブラウザでしか読めないので、ハイドレーション後に入る）
  const name = useSyncExternalStore(
    subscribeStoredNames,
    () => readStoredName(roomId),
    () => null,
  );
  // 押した直後の選択。サーバーの画面が読み直されるまでの間だけ使い、その後はサーバーの値に従う
  const [optimistic, setOptimistic] = useState<number | null | undefined>(
    undefined,
  );
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  const serverVote = name ? (voteOf(roomVotes, name) ?? null) : null;
  const selected = optimistic !== undefined ? optimistic : serverVote;

  /** アクションを呼ぶ。断られたら画面を読み直して実際の状態に戻す */
  const call = async (
    path: "join" | "vote" | "unvote" | "leave",
    data: Record<string, unknown>,
  ): Promise<boolean> => {
    const reply = await action(`/room/[id]?${path}`, {
      params: { id: roomId },
      data,
    });
    if (!reply.ok) await router.refresh();
    return reply.ok;
  };

  // 参加
  const handleJoin = async (formData: FormData) => {
    const n = formData.get("name")?.toString().trim();
    if (!n) return;

    // 覚えておく部屋は 1 つだけ。名前を先に覚えるので、画面は送信の完了を待たずに切り替わる
    saveStoredName(roomId, n);
    setJoining(true);
    setJoinError(null);
    try {
      // 断られたのに名前を覚えたままだと、参加していないのに投票の画面が出る
      if (!(await call("join", { name: n }))) {
        clearStoredNames();
        setJoinError("この名前では参加できないか、ルームが満員です");
      }
    } finally {
      setJoining(false);
    }
  };

  // 投票。同じカードをもう一度押すと選択を解除（投票の取り消し）
  const handleVote = async (value: number) => {
    if (!name) return;
    const next = selected === value ? null : value;
    setOptimistic(next);
    try {
      if (next === null) await call("unvote", { name });
      else await call("vote", { name, value: next });
    } finally {
      setOptimistic(undefined);
    }
  };

  // 退出
  const handleLeave = async () => {
    if (!name) return;
    clearStoredNames();
    setOptimistic(undefined);
    await call("leave", { name });
  };

  return (
    <div className="space-y-6">
      {/* 未参加 */}
      {!name && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleJoin(new FormData(e.currentTarget));
          }}
          className="space-y-4 rounded-xl bg-white p-6 shadow"
        >
          <h3 className="text-center text-lg font-bold text-slate-900">
            参加者名を入力
          </h3>

          <input
            name="name"
            placeholder="あなたの名前"
            required
            maxLength={MAX_NAME_LENGTH}
            className="w-full rounded-lg border bg-white px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:outline-none"
          />

          {joinError && (
            <p role="alert" className="text-center text-sm text-red-600">
              {joinError}
            </p>
          )}

          {/* ハイドレーション前に送ると標準の GET 送信になり入力が消えるので、それまでは送れなくする */}
          <button
            type="submit"
            disabled={!hydrated || joining}
            className="rounded-lx w-full bg-blue-600 py-3 text-lg font-semibold text-white transition hover:bg-blue-700 active:scale-95 disabled:opacity-50"
          >
            参加
          </button>
        </form>
      )}

      {/* 参加済み */}
      {name && (
        <div className="space-y-6 rounded-xl bg-white p-6 shadow">
          <div className="text-center">
            <p className="text-sm text-slate-600">参加者名</p>
            <p className="text-lg font-semibold text-slate-900">{name}</p>
          </div>

          {/* 投票 */}
          <div className="space-y-4">
            <p className="text-center font-medium text-slate-800">
              見積もりを選択
            </p>

            <div className="flex flex-wrap justify-center gap-3">
              {CARDS.map((v) => {
                const isSelected = selected === v;

                return (
                  <button
                    key={v}
                    type="button"
                    onClick={() => void handleVote(v)}
                    disabled={revealed}
                    className={`h-24 w-16 rounded-xl border text-2xl font-extrabold shadow transition-all duration-150 ${
                      isSelected
                        ? "-translate-y-1 scale-110 border-blue-600 bg-blue-600 text-white shadow-lg"
                        : "bg-white text-slate-900 hover:border-blue-400 hover:bg-blue-50"
                    } ${
                      revealed
                        ? "cursor-not-allowed opacity-50"
                        : "active:scale-95"
                    } `}
                  >
                    {v}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 退出 */}
          <div className="text-center">
            <button
              type="button"
              onClick={() => void handleLeave()}
              className="text-sm text-red-600 hover:underline"
            >
              退出する
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
