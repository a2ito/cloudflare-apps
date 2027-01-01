/**
 * インストール可能にするための Service Worker。
 *
 * 記録やコメントは他の人の投稿で変わるうえ、ログインした本人にしか
 * 見せてはいけないので、HTML と API は一切キャッシュしない。
 * キャッシュするのはビルド済みの静的アセットと、オフライン時に見せる
 * 案内ページだけにしている。
 */
// v2: 旧版（Next.js）の /_next/static/ と古い /offline のキャッシュを、有効化のときに捨てる
// v3: ログイン中の人の名前が入った /offline が残っていることがあるので、捨てて取り直す
const CACHE = "tabilog-v3";
const OFFLINE_URL = "/offline";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      // ログイン中に入ると、名前の入ったヘッダごと残り、ログアウトしても消えない。Cookie を付けずに取る
      .then((cache) =>
        cache.add(new Request(OFFLINE_URL, { credentials: "omit" })),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

/** 内容がハッシュ付きで固定される、キャッシュして安全なアセットか */
function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/assets/") || url.pathname.startsWith("/icons/")
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (isStaticAsset(url)) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ??
          fetch(request).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE).then((cache) => cache.put(request, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  // 画面遷移はネットワーク優先。圏外のときだけ案内ページを見せる
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() =>
        caches.match(OFFLINE_URL).then((hit) => hit ?? Response.error()),
      ),
    );
  }
});
