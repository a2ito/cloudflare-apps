import type { HeadDescriptor } from "void";
import { ADMIN_THEME_COLOR } from "./admin-manifest";

const MAIN_THEME_COLOR = "#10b981";
const DESCRIPTION =
  "ログイン不要。旅行やイベントの立替を記録して、最小回数で精算できる割り勘アプリ。";

/**
 * 全画面で共通の head。旧版の root layout の metadata と viewport に当たる。
 * iOS はマニフェストの display を見ないため、apple-mobile-web-app-* で単独起動を指定する。
 * viewport-fit=cover は、ホーム画面から起動したときに端末の表示領域いっぱいに広げるため。
 */
const MAIN_HEAD: HeadDescriptor = {
  title: "warikan | みんなで割り勘",
  meta: [
    {
      name: "viewport",
      content: "width=device-width, initial-scale=1, viewport-fit=cover",
    },
    { name: "description", content: DESCRIPTION },
    { name: "application-name", content: "warikan" },
    { name: "theme-color", content: MAIN_THEME_COLOR },
    { name: "mobile-web-app-capable", content: "yes" },
    { name: "apple-mobile-web-app-capable", content: "yes" },
    { name: "apple-mobile-web-app-title", content: "warikan" },
    { name: "apple-mobile-web-app-status-bar-style", content: "default" },
  ],
  link: [
    { rel: "manifest", href: "/manifest.webmanifest" },
    { rel: "icon", href: "/icon.svg", type: "image/svg+xml" },
    { rel: "apple-touch-icon", href: "/apple-icon.png", sizes: "180x180" },
  ],
};

/**
 * 管理画面（/admin の下）の head。manifest・ホーム画面の名前・色・アイコンを管理画面用に差し替える。
 * そうすると /admin を開いてインストールしたときに、一般向けとは別のアプリになる。
 * link は設定と足し合わされる（差し替わらない）ので、一般向けの manifest と apple-touch-icon はここに含めない。
 */
const ADMIN_HEAD: HeadDescriptor = {
  title: "管理 | warikan",
  meta: [
    ...(MAIN_HEAD.meta ?? []).filter(
      (m) =>
        m.name !== "theme-color" && m.name !== "apple-mobile-web-app-title",
    ),
    { name: "theme-color", content: ADMIN_THEME_COLOR },
    { name: "apple-mobile-web-app-title", content: "warikan 管理" },
    { name: "robots", content: "noindex, nofollow" },
  ],
  link: [
    { rel: "manifest", href: "/admin/manifest.webmanifest" },
    { rel: "icon", href: "/icon.svg", type: "image/svg+xml" },
    {
      rel: "apple-touch-icon",
      href: "/admin/apple-icon.png",
      sizes: "180x180",
    },
  ],
};

/**
 * URL のパスから、そのページの head の既定値を決める。
 * 旧版は Next.js の layout ごとに metadata を持っていたが、Void の head は layout からは返せない。
 */
export function headForPath(pathname: string): HeadDescriptor {
  const inAdmin = pathname === "/admin" || pathname.startsWith("/admin/");
  return inAdmin ? ADMIN_HEAD : MAIN_HEAD;
}
