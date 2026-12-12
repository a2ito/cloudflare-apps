import { defineHandler, defineHead } from "void";
import { isLocale, type Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/getMessages";
import { getMessages } from "@/i18n/getMessages";
import type { ToolSlug } from "@/config/tools";
import { getAvailableTools } from "@/lib/getAvailableTools";
import { buildHead } from "@/lib/head";
import type { Shell } from "@/lib/shell";

export type ToolPageProps<K extends ToolSlug> = {
  t: Messages["tools"][K];
};

/** 枠（サイドバー・ヘッダ・head）の文言と道具の一覧。ミドルウェアが shared に載せる */
export async function loadShell(lang: Locale): Promise<Shell> {
  const [t, tools] = await Promise.all([
    getMessages(lang),
    getAvailableTools(lang),
  ]);
  return {
    lang,
    appTitle: t.app.title,
    appDescription: t.app.description,
    utilitiesLabel: t.menu.utilities,
    backToHome: t.common.backToHome,
    tools,
  };
}

/** /[lang] のトップ。知らない言語は 404（旧版の [lang]/layout の notFound）。一覧は layout の shell から描く */
export const homeLoader = defineHandler((c) => {
  const lang = c.req.param("lang");
  if (lang === undefined || !isLocale(lang)) return c.notFound();
  return {};
});

/** /[lang]/tools/<slug>。その道具の文言だけを渡す（枠は layout が shared から描く） */
export function toolLoader<K extends ToolSlug>(slug: K) {
  return defineHandler<ToolPageProps<K>>(async (c) => {
    const lang = c.req.param("lang");
    if (lang === undefined || !isLocale(lang)) return c.notFound();
    return { t: (await getMessages(lang)).tools[slug] };
  });
}

export const pageHead = defineHead((c) => {
  const shell = c.get("shared")?.shell;
  return shell ? buildHead(shell, new URL(c.req.url).pathname) : undefined;
});
