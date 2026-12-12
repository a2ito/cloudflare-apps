import { clientOnly } from "@/components/client-only";

// 盤面の乱数やベスト記録（localStorage）をサーバー側の描画と食い違わせないよう、
// ゲーム本体はブラウザでだけ描画する
const Game = clientOnly(() => import("@/games/minesweeper/components/Game"));

export default function Page() {
  return <Game />;
}
