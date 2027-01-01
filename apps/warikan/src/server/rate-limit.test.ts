import { describe, expect, it } from "vitest";
import { clientKey } from "./rate-limit";

describe("clientKey", () => {
  it("IPv4 はそのまま使う", () => {
    expect(clientKey("192.0.2.1")).toBe("192.0.2.1");
  });

  it("IPv6 は先頭の 64 ビットが同じなら同じ送り元として数える", () => {
    const key = clientKey("2001:db8:1:2:3:4:5:6");
    expect(key).toBe("2001:db8:1:2");
    expect(clientKey("2001:0DB8:0001:0002::9")).toBe(key);
    expect(clientKey("2001:db8:1:3::9")).not.toBe(key);
    expect(clientKey("2001:db8::1")).toBe("2001:db8:0:0");
    expect(clientKey("::1")).toBe("0:0:0:0");
  });

  it("IP が分からなくても落ちない", () => {
    expect(clientKey(undefined)).toBe("unknown");
  });
});
