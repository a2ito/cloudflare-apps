import type { Locale } from "@/i18n/config";

/**
 * 全画面共通の枠（サイドバー・ヘッダ・head）に要る文言と道具の一覧。
 * 旧版は AdminLayout がブラウザで取りに行っていたが、loader で作って props で渡す
 * （初回の HTML に最初から入り、「Loading...」が見えない）
 */
export type Shell = {
  lang: Locale;
  appTitle: string;
  appDescription: string;
  utilitiesLabel: string;
  backToHome: string;
  tools: { slug: string; name: string; description: string }[];
};

declare module "void" {
  interface CloudContextVariables {
    /** ミドルウェアが載せ、layout が useShared() で読む。/[lang]/... のときだけ入る */
    shared: { shell: Shell } | undefined;
  }
}
