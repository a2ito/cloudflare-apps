import { defineHandler } from "void";

export type Difficulty = "easy" | "normal" | "hard";

export interface Props {
  difficulty: Difficulty;
}

const DIFFICULTIES: readonly Difficulty[] = ["easy", "normal", "hard"];

const isDifficulty = (value: unknown): value is Difficulty =>
  DIFFICULTIES.includes(value as Difficulty);

/** 難易度はクエリ（/game?difficulty=hard）で受ける。知らない値は normal にする */
export const loader = defineHandler<Props>((c) => {
  const value = c.req.query("difficulty");
  return { difficulty: isDifficulty(value) ? value : "normal" };
});
