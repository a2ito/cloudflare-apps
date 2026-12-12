import { describe, expect, it } from "vitest";
import { generatePassword } from "./password";

const all = { lowercase: true, uppercase: true, numbers: true, symbols: true };

describe("generatePassword", () => {
  it("指定した長さで作る", () => {
    expect(generatePassword({ length: 24, ...all })).toHaveLength(24);
  });

  it("文字種を 1 つも選ばなければ空", () => {
    expect(
      generatePassword({
        length: 12,
        lowercase: false,
        uppercase: false,
        numbers: false,
        symbols: false,
      }),
    ).toBe("");
  });

  it("選んだ文字種だけを使う", () => {
    const password = generatePassword({
      length: 200,
      lowercase: false,
      uppercase: false,
      numbers: true,
      symbols: false,
    });
    expect(password).toMatch(/^[0-9]{200}$/);
  });

  it("毎回違う値になる（Math.random の固定値ではない）", () => {
    const a = generatePassword({ length: 32, ...all });
    const b = generatePassword({ length: 32, ...all });
    expect(a).not.toBe(b);
  });
});
