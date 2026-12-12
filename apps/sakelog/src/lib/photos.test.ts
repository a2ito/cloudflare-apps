import { describe, expect, it, vi } from "vitest";
import { MAX_PHOTO_BYTES, MAX_PHOTOS_PER_DRINK } from "@/lib/photo-limits";

// photos.ts は cloudflare:workers を読む。ここで試す関数は env に触れない
vi.mock("@/lib/cloudflare", () => ({ getEnv: vi.fn() }));
const { nonEmptyFiles, photoUrl, PHOTO_KEY_PREFIX, validatePhotos } =
  await import("./photos");

const file = (type: string, size = 10, name = "a") =>
  new File([new Uint8Array(size)], name, { type });

describe("photoUrl", () => {
  it("基底 URL があれば R2 のカスタムドメインを直に指す（末尾の / は重ねない）", () => {
    expect(photoUrl("https://photos.example.com", "drinks/1/a.jpg")).toBe(
      "https://photos.example.com/drinks/1/a.jpg",
    );
    expect(photoUrl("https://photos.example.com//", "drinks/1/a.jpg")).toBe(
      "https://photos.example.com/drinks/1/a.jpg",
    );
  });

  it("基底 URL が無ければ /api/photos（Worker 経由）へ落とす", () => {
    expect(photoUrl(undefined, "drinks/1/a.jpg")).toBe(
      "/api/photos/drinks/1/a.jpg",
    );
    expect(photoUrl("", "drinks/1/a.jpg")).toBe("/api/photos/drinks/1/a.jpg");
  });

  it("キーの接頭辞は /api/photos が辿らせる範囲と同じ", () => {
    expect(PHOTO_KEY_PREFIX).toBe("drinks/");
  });
});

describe("validatePhotos", () => {
  it("画像の種類・大きさ・枚数が収まっていれば null", () => {
    expect(
      validatePhotos([file("image/jpeg"), file("image/png", MAX_PHOTO_BYTES)]),
    ).toBeNull();
    expect(validatePhotos([])).toBeNull();
  });

  it("対応していない種類は断る", () => {
    expect(validatePhotos([file("application/pdf")])).toBe(
      "対応していない画像形式です: application/pdf",
    );
    expect(validatePhotos([file("")])).toBe("対応していない画像形式です: 不明");
  });

  it("大きすぎる写真と、多すぎる枚数は断る", () => {
    expect(validatePhotos([file("image/jpeg", MAX_PHOTO_BYTES + 1)])).toBe(
      "画像サイズは 5MB 以下にしてください",
    );
    expect(
      validatePhotos(
        Array.from({ length: MAX_PHOTOS_PER_DRINK + 1 }, () =>
          file("image/jpeg"),
        ),
      ),
    ).toBe(`写真は一度に ${MAX_PHOTOS_PER_DRINK} 枚までです`);
  });
});

describe("nonEmptyFiles", () => {
  it("何も選ばずに送られた空のファイルを除く", () => {
    expect(
      nonEmptyFiles([file("image/jpeg", 0), file("image/jpeg", 1)]),
    ).toHaveLength(1);
  });
});
