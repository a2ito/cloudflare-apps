import { describe, expect, it } from "vitest";
import {
  attachmentKey,
  checkUpload,
  contentDisposition,
  sanitizeFileName,
  sniffContentType,
} from "./attachment";
import { MAX_ATTACHMENT_BYTES } from "./attachment-limits";

const bytes = (...values: (number | string)[]) =>
  new Uint8Array(
    values.flatMap((v) =>
      typeof v === "string" ? [...v].map((c) => c.charCodeAt(0)) : [v],
    ),
  );

describe("sniffContentType", () => {
  it.each([
    [bytes(0xff, 0xd8, 0xff, 0xe0), "image/jpeg"],
    [bytes(0x89, "PNG", 0x0d, 0x0a, 0x1a, 0x0a), "image/png"],
    [bytes("GIF89a"), "image/gif"],
    [bytes("RIFF", 0, 0, 0, 0, "WEBP"), "image/webp"],
    [bytes("%PDF-1.7"), "application/pdf"],
  ])("中身の先頭から形式を決める（%#）", (head, type) => {
    expect(sniffContentType(head)).toBe(type);
  });

  it.each([
    bytes("<html>"),
    bytes("RIFF", 0, 0, 0, 0, "WAVE"),
    bytes(),
    bytes(0xff, 0xd8),
  ])("知らない形式は null（%#）", (head) =>
    expect(sniffContentType(head)).toBeNull(),
  );
});

describe("attachmentKey", () => {
  it("todo の ID と UUID と拡張子で作る", () => {
    expect(attachmentKey(3, "application/pdf", "u-u-i-d")).toBe(
      "todos/3/u-u-i-d.pdf",
    );
  });
});

describe("sanitizeFileName", () => {
  it("パスと制御文字と引用符を落とす", () => {
    expect(sanitizeFileName('../../a"b\u0000.png', "image/png")).toBe("ab.png");
  });
  it("空になったら拡張子付きの既定の名前にする", () => {
    expect(sanitizeFileName("  ", "application/pdf")).toBe("attachment.pdf");
  });
  it("長い名前は拡張子を残して切る", () => {
    const name = sanitizeFileName(`${"あ".repeat(200)}.pdf`, "application/pdf");
    expect(name).toHaveLength(120);
    expect(name.endsWith(".pdf")).toBe(true);
  });
});

describe("contentDisposition", () => {
  it("日本語の名前は filename* で渡し、filename は ASCII だけにする", () => {
    expect(contentDisposition("資料 v2.pdf", true)).toBe(
      `inline; filename="__ v2.pdf"; filename*=UTF-8''%E8%B3%87%E6%96%99%20v2.pdf`,
    );
  });
});

describe("checkUpload", () => {
  const file = (size: number, name = "a.png") =>
    ({ size, name }) as unknown as File;

  it("数とサイズが範囲内なら null", () => {
    expect(checkUpload([file(1), file(MAX_ATTACHMENT_BYTES)], 0)).toBeNull();
  });
  it("一度に 6 件以上は断る", () => {
    expect(
      checkUpload(
        Array.from({ length: 6 }, () => file(1)),
        0,
      ),
    ).toBe("添付は一度に 5 件までです");
  });
  it("1 件の todo に 21 件以上は断る", () => {
    expect(checkUpload([file(1), file(1)], 19)).toBe(
      "添付は 1 件の todo に 20 件までです",
    );
  });
  it("合計が 25MB を超えたら断る", () => {
    expect(
      checkUpload(
        [
          file(MAX_ATTACHMENT_BYTES),
          file(MAX_ATTACHMENT_BYTES),
          file(MAX_ATTACHMENT_BYTES),
        ],
        0,
      ),
    ).toBe("一度に送れる添付は合計 25.0MB までです");
  });
  it("大きすぎるファイルは名前を出して断る", () => {
    expect(checkUpload([file(MAX_ATTACHMENT_BYTES + 1, "big.pdf")], 0)).toBe(
      "big.pdf は大きすぎます（10.0MB まで）",
    );
  });
});
