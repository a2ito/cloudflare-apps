/**
 * 参加者名の置き場所。ログインは無く、名前は localStorage の `planning-poker:<roomId>` に
 * `{"name": ...}` として置くだけ（本人確認は無い）。
 *
 * React から読めるよう、変更を購読できるようにしてある（useSyncExternalStore 用）。
 * 他のタブでの変更は storage イベントで拾う。
 */
export const STORAGE_PREFIX = "planning-poker:";

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

export function subscribeStoredNames(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** そのルームで使っている名前。無い・壊れているときは null */
export function readStoredName(roomId: string): string | null {
  const raw = localStorage.getItem(`${STORAGE_PREFIX}${roomId}`);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const name = (parsed as { name?: unknown }).name;
    return typeof name === "string" && name !== "" ? name : null;
  } catch {
    return null;
  }
}

/** 前回のルーム（最初に見つかった planning-poker のキー）の ID */
export function readLastRoomId(): string | null {
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith(STORAGE_PREFIX))
      return key.slice(STORAGE_PREFIX.length);
  }
  return null;
}

/** 覚えておく部屋は 1 つだけにする。他のルームの名前は消してから書く */
export function saveStoredName(roomId: string, name: string): void {
  clearStoredNames();
  localStorage.setItem(`${STORAGE_PREFIX}${roomId}`, JSON.stringify({ name }));
  notify();
}

export function clearStoredNames(): void {
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith(STORAGE_PREFIX)) keys.push(key);
  }
  keys.forEach((key) => localStorage.removeItem(key));
  notify();
}
