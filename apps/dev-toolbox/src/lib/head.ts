import type { HeadConfig } from "void";
import { locales } from "@/i18n/config";
import type { Shell } from "@/lib/shell";

/**
 * 画面の head。旧版の generateMetadata と同じ内容（タイトルは全画面でアプリ名）。
 * canonical は、旧版は root layout が lang を受け取れず /undefined になっていたので、そのページ自身のパスにした
 */
export function buildHead(shell: Shell, pathname: string): HeadConfig {
  const { lang, appTitle, appDescription } = shell;
  return {
    title: appTitle,
    // 旧版は default のタイトルだけで、テンプレートは付かなかった
    titleTemplate: "",
    meta: [
      { name: "description", content: appDescription },
      { property: "og:title", content: appTitle },
      { property: "og:description", content: appDescription },
      { property: "og:url", content: `/${lang}` },
      { property: "og:site_name", content: appTitle },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: lang === "ja" ? "ja_JP" : "en_US" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: appTitle },
      { name: "twitter:description", content: appDescription },
    ],
    link: [
      { rel: "canonical", href: pathname },
      ...locales.map((locale) => ({
        rel: "alternate",
        hreflang: locale,
        href: `/${locale}`,
      })),
    ],
  };
}
