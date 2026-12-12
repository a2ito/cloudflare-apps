import { describe, expect, it } from "vitest";
import { checkOutboundUrl } from "./outbound-url";

describe("checkOutboundUrl（OGP チェッカーの SSRF 対策）", () => {
  it("公開された http・https の URL は通す", () => {
    for (const raw of ["https://example.com/a?b=1", "http://example.com"]) {
      const result = checkOutboundUrl(raw);
      expect(result.ok).toBe(true);
    }
  });

  it.each([
    "not a url",
    "ftp://example.com",
    "file:///etc/passwd",
    "javascript:alert(1)",
  ])("URL でない・http(s) でないものは断る: %s", (raw) => {
    expect(checkOutboundUrl(raw).ok).toBe(false);
  });

  it("認証情報つきの URL は断る", () => {
    expect(checkOutboundUrl("https://user:pass@example.com").ok).toBe(false);
  });

  it.each([
    "http://localhost/",
    "http://foo.localhost/",
    "http://printer.local/",
    "http://db.internal/",
    "http://127.0.0.1/",
    "http://10.0.0.1/",
    "http://169.254.169.254/latest/meta-data/",
    "http://172.16.0.1/",
    "http://192.168.1.1/",
    "http://100.64.0.1/",
    "http://[::1]/",
    "http://[::ffff:127.0.0.1]/",
    "http://[fe80::1]/",
    "http://[fd00::1]/",
    // 10 進や 16 進の書き方は URL が正規化するので、ここでも弾ける
    "http://2130706433/",
    "http://0x7f.0.0.1/",
  ])("内部向けのアドレスは断る: %s", (raw) => {
    expect(checkOutboundUrl(raw).ok).toBe(false);
  });
});
