import { action, useRouter } from "@void/react";
import { type FormEvent, useState } from "react";
import { MAX_DEVICE_NAME_LENGTH } from "@/lib/limits";
import { useHydrated } from "@/lib/use-hydrated";

type Created = { name: string; token: string };

const describe = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/** 端末を登録し、発行したトークンをその場で 1 回だけ見せる */
export function DeviceForm({ apiOrigin }: { apiOrigin: string }) {
  const router = useRouter();
  // ハイドレーション前に送ると標準の GET 送信になり入力が消えるので、それまでは送れなくする
  const hydrated = useHydrated();
  const [name, setName] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Created | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    setCreated(null);
    try {
      const reply = await action("/?create", { data: { name } });
      if (!reply.ok) {
        setError(reply.error.message);
        return;
      }
      const result = reply.result;
      if (!result) {
        setError(
          "登録の結果を受け取れませんでした。画面を読み込み直してください",
        );
        return;
      }
      setCreated({ name: result.name, token: result.token });
      setName("");
      // 結果を返すアクションは一覧を読み直さないので、ここで読み直す
      await router.refresh().catch((refreshError: unknown) => {
        setError(
          `端末は登録しましたが、一覧を更新できませんでした（${describe(refreshError)}）。画面を読み込み直してください`,
        );
      });
    } catch (e) {
      setError(`登録に失敗しました（${describe(e)}）`);
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="space-y-3">
      <form onSubmit={(event) => void submit(event)} className="flex gap-2">
        <input
          name="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          maxLength={MAX_DEVICE_NAME_LENGTH}
          placeholder="端末名（例: 書斎の Mac）"
          aria-label="端末名"
          className="min-w-0 flex-1 rounded-md border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
        />
        <button
          type="submit"
          disabled={!hydrated || pending}
          className="rounded-md bg-sky-600 px-4 py-2 font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
        >
          登録
        </button>
      </form>
      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      {created && (
        <div
          role="status"
          className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm dark:border-amber-800 dark:bg-amber-950"
        >
          <p className="font-semibold">
            「{created.name}
            」を登録しました。トークンはこの画面でしか表示されません
          </p>
          <p>エージェントの設定に次の 2 つを書いてください。</p>
          <pre className="overflow-x-auto rounded bg-white p-2 text-xs select-all dark:bg-zinc-900">
            {`WIFI_MONITOR_URL=${apiOrigin}\nWIFI_MONITOR_TOKEN=${created.token}`}
          </pre>
          <p className="text-zinc-600 dark:text-zinc-400">
            控え損ねたら、端末を消して登録し直してください。
          </p>
        </div>
      )}
    </div>
  );
}
