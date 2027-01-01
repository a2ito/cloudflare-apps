import { describe, expect, it } from "vitest";
import { readTextPrefix } from "./ogp-body";

describe("readTextPrefix", () => {
  it("上限に収まる本文はすべて読む（複数バイト文字が分かれて届いても崩れない）", async () => {
    const bytes = new TextEncoder().encode("あいう");
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes.subarray(0, 4));
        controller.enqueue(bytes.subarray(4));
        controller.close();
      },
    });
    expect(await readTextPrefix(new Response(stream), 100)).toBe("あいう");
  });

  it("終わらない本文は上限で打ち切り、取得も止める", async () => {
    let cancelled = false;
    const stream = new ReadableStream<Uint8Array>({
      pull: (controller) => controller.enqueue(new Uint8Array(1000).fill(97)),
      cancel: () => {
        cancelled = true;
      },
    });
    const text = await readTextPrefix(new Response(stream), 2500);
    expect(text).toHaveLength(2500);
    expect(cancelled).toBe(true);
  });

  it("本文が無ければ空", async () => {
    expect(await readTextPrefix(new Response(null), 100)).toBe("");
  });
});
