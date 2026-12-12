// src/components/LanguageSwitcher.tsx
"use client";

import { useRouter } from "@void/react";
import { locales, type Locale } from "@/i18n/config";

export default function LanguageSwitcher({ lang }: { lang: Locale }) {
  const router = useRouter();

  const switchLang = (next: string) => {
    // 今開いている道具のページを保ったまま、先頭の言語だけを替える
    const rest = window.location.pathname.replace(/^\/(ja|en)/, "");
    router.visit(`/${next}${rest}`);
  };

  return (
    <select
      value={lang}
      onChange={(e) => switchLang(e.target.value)}
      className="rounded border px-2 py-1
        bg-white dark:bg-gray-800"
    >
      {locales.map((l) => (
        <option key={l} value={l}>
          {l.toUpperCase()}
        </option>
      ))}
    </select>
  );
}
