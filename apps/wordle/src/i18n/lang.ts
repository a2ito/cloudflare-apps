// 対応している言語。足すときは src/pages/<lang>.tsx と <lang>.server.ts、src/locales/<lang>/common.json も置く
export const LANGS = ["ja", "en"] as const;
export type Lang = (typeof LANGS)[number];
