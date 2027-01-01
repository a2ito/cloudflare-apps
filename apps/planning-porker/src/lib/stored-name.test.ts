import { beforeEach, describe, expect, it, vi } from "vitest";
import { refreshUnlessSending, whileSending } from "./sending";
import {
  readStoredName,
  readStoredVote,
  saveStoredName,
  saveStoredVote,
} from "./stored-name";

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    get length() {
      return store.size;
    },
    key: (i: number) => [...store.keys()][i] ?? null,
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  });
});

describe("選んだカードの記憶", () => {
  it("名前と並べて覚え、取り消すと消える", () => {
    saveStoredName("r1", "alice");
    expect(readStoredVote("r1")).toBeNull();
    saveStoredVote("r1", 8);
    expect(readStoredVote("r1")).toBe(8);
    expect(readStoredName("r1")).toBe("alice");
    saveStoredVote("r1", null);
    expect(readStoredVote("r1")).toBeNull();
  });

  it("参加していないルームには何も残さない", () => {
    saveStoredVote("r1", 8);
    expect(localStorage.length).toBe(0);
  });
});

describe("送信中の読み直し", () => {
  it("送信中は読み直さず、終わったら（失敗でも）読み直せる", async () => {
    const refresh = vi.fn();
    await expect(
      whileSending(async () => {
        refreshUnlessSending(refresh);
        throw new Error("失敗");
      }),
    ).rejects.toThrow("失敗");
    expect(refresh).not.toHaveBeenCalled();
    refreshUnlessSending(refresh);
    expect(refresh).toHaveBeenCalledOnce();
  });
});
