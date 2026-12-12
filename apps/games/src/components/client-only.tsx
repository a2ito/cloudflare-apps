import {
  lazy,
  Suspense,
  useSyncExternalStore,
  type ComponentType,
} from "react";

const subscribe = () => () => {};

/** ハイドレーションが終わったら true（サーバと最初の描画は false） */
const useHydrated = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

const Loading = () => <p className="text-center opacity-60">読み込み中…</p>;

/**
 * ブラウザでだけ描画するコンポーネントにする。
 * 盤面の乱数やベスト記録（localStorage）をサーバー側の描画と食い違わせないため。
 * サーバと読み込み中は「読み込み中…」を出す。
 */
export function clientOnly(
  load: () => Promise<{ default: ComponentType }>,
): ComponentType {
  const Lazy = lazy(load);
  return function ClientOnly() {
    const hydrated = useHydrated();
    return (
      <Suspense fallback={<Loading />}>
        {hydrated ? <Lazy /> : <Loading />}
      </Suspense>
    );
  };
}
