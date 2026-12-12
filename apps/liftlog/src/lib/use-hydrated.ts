import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * ブラウザでハイドレーションが終わったら true になる（SSR とハイドレーションの最初の描画は false）。
 *
 * フォームの送信は JS（useForm）で受け取る作りなので、ハイドレーション前に送ると
 * ブラウザの標準の送信（GET で同じ URL へ）になり、入力が消える。
 * 送信ボタンをこれが true になるまで無効にして、それを防ぐ。
 * ボタンが無効なら Enter キーでの暗黙の送信も起きない。
 *
 * useEffect + useState ではなく useSyncExternalStore を使うのは、
 * サーバとクライアントで描画が食い違う警告を出さずに、ハイドレーション後すぐ true にできるため。
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
