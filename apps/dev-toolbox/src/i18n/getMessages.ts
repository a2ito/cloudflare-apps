// src/i18n/getMessages.ts
import type { Locale } from "./config";
import type ja from "./messages/ja";

/** 画面の文言。ja を型の基準にする（en は ToolSlug の網羅だけを型で確かめている） */
export type Messages = typeof ja;

export async function getMessages(locale: Locale): Promise<Messages> {
  switch (locale) {
    case "en":
      return (await import("./messages/en")).default;
    case "ja":
    default:
      return (await import("./messages/ja")).default;
  }
}
