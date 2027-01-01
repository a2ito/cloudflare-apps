import { describe, expect, it } from "vitest";
import { parseJson, readTextWithin } from "./body";

/** Content-Length の付かない、少しずつ届く本文 */
const streamed = (chunks: Uint8Array[]) =>
  new Request("http://localhost/", {
    method: "POST",
    body: new ReadableStream<Uint8Array>({
      start(controller) {
        chunks.forEach((chunk) => controller.enqueue(chunk));
        controller.close();
      },
    }),
    duplex: "half",
  } as RequestInit);

describe("readTextWithin", () => {
  it("上限ちょうどまでは読む（複数バイト文字が分かれて届いても崩れない）", async () => {
    const bytes = new TextEncoder().encode("あいう");
    const request = streamed([bytes.subarray(0, 4), bytes.subarray(4)]);
    expect(await readTextWithin(request, 9)).toBe("あいう");
  });

  it("Content-Length が無くても、上限を超えたら null", async () => {
    const request = streamed([new Uint8Array(6), new Uint8Array(6)]);
    expect(request.headers.get("content-length")).toBeNull();
    expect(await readTextWithin(request, 9)).toBeNull();
  });

  it("本文が無ければ空", async () => {
    expect(await readTextWithin(new Request("http://localhost/"), 9)).toBe("");
  });
});

describe("parseJson", () => {
  it("読めなければ undefined", () => {
    expect(parseJson('{"a":1}')).toEqual({ a: 1 });
    expect(parseJson("{")).toBeUndefined();
  });
});
