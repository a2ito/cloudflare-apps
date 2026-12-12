import GameClient from "@/components/GameClient";
import type { Props } from "./game.server";

export default function GamePage({ difficulty }: Props) {
  // 難易度を変えて遊び直したときに盤面を作り直すよう、難易度で描き分ける
  return <GameClient key={difficulty} difficulty={difficulty} />;
}
