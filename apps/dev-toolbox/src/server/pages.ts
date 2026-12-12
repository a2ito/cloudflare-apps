import { defineHandler, defineHead } from "void";
import { isLocale } from "@/i18n/config";
import type { Messages } from "@/i18n/getMessages";
import { getMessages } from "@/i18n/getMessages";
import type { ToolSlug } from "@/config/tools";
import { getAvailableTools } from "@/lib/getAvailableTools";
import { buildHead } from "@/lib/head";
import type { Shell } from "@/lib/shell";

export type PageProps = { shell: Shell };
export type ToolPageProps<K extends ToolSlug> = PageProps & {
  t: Messages["tools"][K];
};

async function loadShell(lang: Parameters<typeof getMessages>[0]) {
  const [t, tools] = await Promise.all([
    getMessages(lang),
    getAvailableTools(lang),
  ]);
  const shell: Shell = {
    lang,
    appTitle: t.app.title,
    appDescription: t.app.description,
    utilitiesLabel: t.menu.utilities,
    backToHome: t.common.backToHome,
    tools,
  };
  return { shell, t };
}

/** /[lang] のトップ。知らない言語は 404（旧版の [lang]/layout の notFound） */
export const homeLoader = defineHandler<PageProps>(async (c) => {
  const lang = c.req.param("lang");
  if (lang === undefined || !isLocale(lang)) return c.notFound();
  return { shell: (await loadShell(lang)).shell };
});

/** /[lang]/tools/<slug>。枠のデータに、その道具の文言を足す */
export function toolLoader<K extends ToolSlug>(slug: K) {
  return defineHandler<ToolPageProps<K>>(async (c) => {
    const lang = c.req.param("lang");
    if (lang === undefined || !isLocale(lang)) return c.notFound();
    const { shell, t } = await loadShell(lang);
    return { shell, t: t.tools[slug] };
  });
}

export const pageHead = defineHead<PageProps>((c, { shell }) =>
  buildHead(shell, new URL(c.req.url).pathname),
);
