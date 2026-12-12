import { describe, expect, it, vi } from "vitest";
import { succeed, fail } from "@/lib/action-result";
import { fakeContext, testUser } from "@/test/context";

// ログインの確認（better-auth）は Worker の外では動かない
vi.mock("@/server/auth", () => ({ getSessionUser: async () => null }));

const { defineFormAction, readFormData } = await import("@/server/action");

type Context = ReturnType<typeof fakeContext>;
type Handler = (c: never) => Promise<Response | undefined>;
const call = (handler: unknown, c: Context) => (handler as Handler)(c as never);

describe("readFormData", () => {
  const read = (c: Context) => readFormData(c as never);

  it("JSON の本文を FormData にする（数値は文字列、null と undefined は無いものとする）", async () => {
    const formData = await read(
      fakeContext({
        user: testUser,
        body: { name: "卵", amount: 10, memo: null, url: undefined },
      }),
    );
    expect(formData && Object.fromEntries(formData)).toEqual({
      name: "卵",
      amount: "10",
    });
  });

  it("multipart の本文はそのまま FormData として読む（File を含む）", async () => {
    const body = new FormData();
    body.set("name", "卵");
    body.set(
      "image",
      new File([new Uint8Array(3)], "a.jpg", { type: "image/jpeg" }),
    );
    const formData = await read(fakeContext({ user: testUser, body }));
    expect(formData?.get("name")).toBe("卵");
    const image = formData?.get("image");
    expect(image).toBeInstanceOf(File);
    expect((image as File).size).toBe(3);
  });

  it.each([
    ["JSON の配列", { body: [1, 2], contentType: "application/json" }],
    ["JSON の文字列", { body: "x", contentType: "application/json" }],
    ["text/plain", { body: "name=卵", contentType: "text/plain" }],
  ])("%s は読めない（null）", async (_label, opts) => {
    expect(await read(fakeContext({ user: testUser, ...opts }))).toBeNull();
  });

  it("本文が壊れた JSON でも例外にしない（null）", async () => {
    const c = fakeContext({ user: testUser, body: "{" });
    expect(await read(c)).toBeNull();
  });
});

describe("defineFormAction", () => {
  it("検証の誤りは 422 のテキスト", async () => {
    const run = vi.fn(async () => fail("商品名を入力してください"));
    const response = await call(
      defineFormAction(run),
      fakeContext({ user: testUser, body: {} }),
    );
    expect(response?.status).toBe(422);
    expect(await response?.text()).toBe("商品名を入力してください");
  });

  it("redirect を返したらその画面へ 302", async () => {
    const response = await call(
      defineFormAction(async () => succeed("/products/1")),
      fakeContext({ user: testUser, body: {} }),
    );
    expect(response?.status).toBe(302);
    expect(response?.headers.get("location")).toBe("/products/1");
  });

  it("成功して redirect が無ければ何も返さない（Void が loader を読み直す）", async () => {
    const response = await call(
      defineFormAction(async () => succeed()),
      fakeContext({ user: testUser, body: {} }),
    );
    expect(response === undefined || response.status === 204).toBe(true);
  });

  it("未ログインは 401 で、処理を呼ばない", async () => {
    const run = vi.fn(async () => succeed());
    const response = await call(
      defineFormAction(run),
      fakeContext({ user: null, body: {} }),
    );
    expect(response?.status).toBe(401);
    expect(run).not.toHaveBeenCalled();
  });

  it("本文が読めなければ 415 で、処理を呼ばない", async () => {
    const run = vi.fn(async () => succeed());
    const response = await call(
      defineFormAction(run),
      fakeContext({ user: testUser, body: "x", contentType: "text/plain" }),
    );
    expect(response?.status).toBe(415);
    expect(run).not.toHaveBeenCalled();
  });
});
