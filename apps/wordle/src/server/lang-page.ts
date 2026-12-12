import type { HeadConfig } from "void";
import { LANGS, type Lang } from "@/i18n/lang";
import en from "@/locales/en/common.json";
import ja from "@/locales/ja/common.json";

const MESSAGES = { en, ja } as const satisfies Record<Lang, unknown>;

export interface Props {
  title: string;
  description: string;
}

export const pageProps = (lang: Lang): Props => ({
  title: MESSAGES[lang].title,
  description: MESSAGES[lang].description,
});

export const pageHead = (lang: Lang, { title, description }: Props) =>
  ({
    title,
    meta: [{ name: "description", content: description }],
    link: [
      { rel: "canonical", href: `/${lang}` },
      ...LANGS.map((code) => ({
        rel: "alternate",
        href: `/${code}`,
        hreflang: code,
      })),
    ],
  }) satisfies HeadConfig;
