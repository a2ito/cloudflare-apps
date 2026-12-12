import { describe, expect, it } from "vitest";
import { runAction } from "./run-action";

describe("runAction", () => {
  it("成功なら null", async () => {
    expect(await runAction(async () => ({ ok: true }), "失敗")).toBeNull();
  });

  it("断られたら、サーバが返したメッセージを返す", async () => {
    const message = await runAction(
      async () => ({ ok: false, error: { message: "名前を入力してください" } }),
      "失敗",
    );
    expect(message).toBe("名前を入力してください");
  });

  it("メッセージが空なら、代わりの文言を返す", async () => {
    const message = await runAction(
      async () => ({ ok: false, error: { message: "" } }),
      "追加に失敗しました",
    );
    expect(message).toBe("追加に失敗しました");
  });

  it("通信の失敗などで投げられても、握りつぶさず画面に出す文言にする（未処理の rejection にしない）", async () => {
    const message = await runAction(async () => {
      throw new Error("Failed to fetch");
    }, "追加に失敗しました");
    expect(message).toBe("追加に失敗しました");
  });
});
