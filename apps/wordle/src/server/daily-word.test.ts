import { describe, expect, it } from "vitest";
import { dailyWord, WORDS } from "./daily-word";

describe("WORDS", () => {
  it("すべて小文字の 5 文字（入力は小文字に揃えて比べるため）", () => {
    expect(WORDS.filter((word) => !/^[a-z]{5}$/.test(word))).toEqual([]);
  });

  it("重複しない", () => {
    expect(new Set(WORDS).size).toBe(WORDS.length);
  });
});

describe("dailyWord", () => {
  it("同じ日なら同じ単語（時刻が違っても変わらない）", () => {
    expect(dailyWord(new Date("2026-12-12T00:00:00Z"))).toBe(
      dailyWord(new Date("2026-12-12T23:59:59Z")),
    );
  });

  it("日付は UTC で決まる（日本時間の朝 9 時前でも UTC の日付のまま）", () => {
    // 2026-12-12T20:00:00Z は日本時間では 12/13。UTC の 12/12 と同じ答えになる
    expect(dailyWord(new Date("2026-12-12T20:00:00Z"))).toBe(
      dailyWord(new Date("2026-12-12T00:00:00Z")),
    );
  });

  it("旧版と同じ単語を返す（単語リストの添字を日付の種から引くだけ）", () => {
    // 旧版（vinext）の本番ビルドを 2026-12-12 UTC に叩いて得た値
    expect(dailyWord(new Date("2026-12-12T04:00:00Z"))).toBe("faith");
  });

  it("どの日もリストの中の単語を返す", () => {
    for (let day = 0; day < 400; day += 1) {
      const date = new Date(Date.UTC(2026, 0, 1 + day));
      expect(WORDS).toContain(dailyWord(date));
    }
  });
});
