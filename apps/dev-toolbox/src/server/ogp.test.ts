import { afterEach, describe, expect, it, vi } from "vitest";
import { extractOgp, fetchFollowingSafeRedirects } from "./ogp";

describe("extractOgp", () => {
  it("OGP のメタタグを拾う", () => {
    const html = `<head>
      <meta property="og:title" content="タイトル">
      <meta property="og:type" content="website">
      <meta property="og:image" content="https://example.com/a.png">
      <meta property="og:description" content="説明">
      <meta property="og:site_name" content="サイト">
      <meta property="og:locale" content="ja_JP">
      <meta property="og:url" content="https://example.com/">
    </head>`;
    expect(extractOgp(html)).toEqual({
      title: "タイトル",
      type: "website",
      image: "https://example.com/a.png",
      ogpDescription: "説明",
      siteName: "サイト",
      locale: "ja_JP",
      url: "https://example.com/",
    });
  });

  it("OGP が 1 つも無ければ title タグと description で代える", () => {
    const html = `<title>ページ</title><meta name="description" content="概要">`;
    expect(extractOgp(html)).toEqual({
      title: "ページ",
      ogpDescription: "概要",
    });
  });

  it("属性の順番・引用符・大文字小文字が違っても拾い、最初のものを使う", () => {
    const html = `<META content='It is "ok" > 1' property='OG:Title' />
      <meta content="2 つ目" property="og:title">
      <meta data-x property=og:type content=website>`;
    expect(extractOgp(html)).toEqual({
      title: 'It is "ok" > 1',
      type: "website",
    });
  });

  it("別のタグの属性を、前の meta のものとして拾わない", () => {
    const html = `<meta property="og:title"><a content="違う"></a>`;
    expect(extractOgp(html)).toEqual({});
  });

  it("空の title や、閉じていない title は飛ばす", () => {
    expect(extractOgp("<title></title><title>本物</title>")).toEqual({
      title: "本物",
    });
    expect(
      extractOgp('<script>"<title>"+a</script><title>本物</title>'),
    ).toEqual({ title: "本物" });
  });

  // 以前の正規表現は、閉じていないタグの繰り返しで本文の長さの 2〜3 乗の時間がかかった
  it.each([
    '<meta property="og:title" ',
    "<meta ",
    "<meta a='",
    '<meta a="',
    "<meta " + " ".repeat(50),
    "<title ",
    "<title>a",
  ])("細工した本文（%j の繰り返し）でもすぐ終わる", (part) => {
    const html = part.repeat(Math.ceil((2 * 1024 * 1024) / part.length));
    const startedAt = performance.now();
    extractOgp(html);
    expect(performance.now() - startedAt).toBeLessThan(2000);
  });

  it("何も無ければ空", () => {
    expect(extractOgp("<html></html>")).toEqual({});
  });
});

describe("fetchFollowingSafeRedirects", () => {
  afterEach(() => vi.unstubAllGlobals());

  const redirect = (location: string) =>
    new Response(null, { status: 302, headers: { location } });

  it("リダイレクトを自動では追わず（redirect: manual）、1 回ずつ取りに行く", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(redirect("/next"))
      .mockResolvedValueOnce(new Response("ok"));
    vi.stubGlobal("fetch", fetchMock);

    const response = await fetchFollowingSafeRedirects(
      new URL("https://example.com/start"),
    );

    expect(await response?.text()).toBe("ok");
    expect(String(fetchMock.mock.calls[1][0])).toBe("https://example.com/next");
    for (const call of fetchMock.mock.calls) {
      expect(call[1]).toMatchObject({ redirect: "manual" });
    }
  });

  it("内部向けのアドレスへのリダイレクトは null（追わない）", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(redirect("http://169.254.169.254/latest/"));
    vi.stubGlobal("fetch", fetchMock);

    const response = await fetchFollowingSafeRedirects(
      new URL("https://example.com/"),
    );

    expect(response).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("リダイレクトが続きすぎたら null", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async () => redirect("/loop")),
    );
    expect(
      await fetchFollowingSafeRedirects(new URL("https://example.com/")),
    ).toBeNull();
  });
});
