import type { AppUser } from "@/server/auth";

/** ページの loader / アクションに渡る context のうち、lifelog が使う部分だけを作る */
export function fakeContext(options: {
  user: AppUser | null;
  query?: Record<string, string>;
  /** URL のパラメータ（/entries/[id] の id など） */
  params?: Record<string, string>;
  /** アクションの本文（JSON として送る）。省略すると本文なし */
  body?: unknown;
  /** アクションの本文（multipart として送る。写真つきの保存）。body より優先する */
  form?: FormData;
  contentType?: string;
}) {
  const url = new URL("http://localhost/");
  for (const [key, value] of Object.entries(options.query ?? {}))
    url.searchParams.set(key, value);
  const headers = new Headers();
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
      header: (name: string) => raw.headers.get(name) ?? undefined,
      json: () => raw.clone().json() as Promise<unknown>,
      // 本物の parseBody は multipart のフィールドを名前（photos[0] など）ごとの record にする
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

/** multipart の本文を手早く組み立てる。photos は photos[0], photos[1]... として入れる（useForm の送り方） */
export function photoForm(
  fields: Record<string, string>,
  photos: readonly File[] = [],
): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  photos.forEach((file, index) =>
    form.append(`photos[${index}]`, file, file.name),
  );
  return form;
}
