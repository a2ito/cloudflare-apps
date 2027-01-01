import type { AppUser } from "@/server/auth";

/** ページの loader / アクションとルートに渡る context のうち、todo が使う部分だけを作る */
export function fakeContext(options: {
  user: AppUser | null;
  query?: Record<string, string>;
  /** URL のパラメータ（/todos/[id] の id など） */
  params?: Record<string, string>;
  /** アクションの本文（JSON として送る）。省略すると本文なし */
  body?: unknown;
  /** アクションの本文（multipart として送る。添付つきの保存）。body より優先する */
  form?: FormData;
  contentType?: string;
  headers?: Record<string, string>;
}) {
  const url = new URL("http://localhost/");
  for (const [key, value] of Object.entries(options.query ?? {}))
    url.searchParams.set(key, value);
  const headers = new Headers(options.headers);
  const hasBody = options.body !== undefined || options.form !== undefined;
  // FormData を渡すと content-type（境界つきの multipart）は Request が付ける
  if (options.form === undefined && hasBody)
    headers.set("content-type", options.contentType ?? "application/json");
  const raw = new Request(url, {
    method: hasBody ? "POST" : "GET",
    headers,
    body: options.form ?? (hasBody ? JSON.stringify(options.body) : undefined),
  });
  const params = options.params ?? {};
  const responseHeaders = new Headers();
  return {
    /** loader が c.header で付けた応答ヘッダ。テストで確かめる用 */
    responseHeaders,
    header: (name: string, value: string) => responseHeaders.set(name, value),
    req: {
      url: url.toString(),
      raw,
      method: raw.method,
      header: (name: string) => raw.headers.get(name) ?? undefined,
      json: () => raw.clone().json() as Promise<unknown>,
      // 本物の parseBody は multipart のフィールドを名前（files[0] など）ごとの record にする
      parseBody: async () =>
        Object.fromEntries((await raw.clone().formData()).entries()),
      query: (name: string) => url.searchParams.get(name) ?? undefined,
      param: (name: string) => params[name],
    },
    get: (key: string) => (key === "sessionUser" ? options.user : undefined),
    text: (message: string, status = 200) => new Response(message, { status }),
    notFound: () => new Response("Not Found", { status: 404 }),
    redirect: (location: string, status = 302) =>
      new Response(null, { status, headers: { location } }),
  };
}

export const testUser: AppUser = {
  id: 1,
  email: "tester@example.com",
  name: "Tester",
  image: null,
};

/** multipart の本文を組み立てる。files は files[0], files[1]... として入れる（useForm の送り方） */
export function multipart(
  fields: Record<string, string>,
  files: readonly File[] = [],
): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  files.forEach((file, index) =>
    form.append(`files[${index}]`, file, file.name),
  );
  return form;
}

/** 形式ごとの先頭のバイト列を持つ小さなファイル */
export const sampleFiles = {
  png: (name = "screen.png") =>
    new File(
      [
        new Uint8Array([
          0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3,
        ]),
      ],
      name,
      { type: "image/png" },
    ),
  pdf: (name = "資料.pdf") =>
    new File(["%PDF-1.7\n..."], name, { type: "application/pdf" }),
  /** 画像と申告した HTML。中身で判定するので断られるべきもの */
  fakeImage: (name = "evil.png") =>
    new File(["<html><script>alert(1)</script></html>"], name, {
      type: "image/png",
    }),
};
