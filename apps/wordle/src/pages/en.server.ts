import { defineHandler, defineHead } from "void";
import { pageHead, pageProps, type Props } from "@/server/lang-page";

export type { Props };

// 言語ごとにページを置く（/[lang] の動的ルートにしない）。動的ルートだと /robots.txt のような
// 静的ファイルや /phpinfo までその言語のページとして先に拾われ、静的ファイルが 404 になる。
// 言語以外のパスは Void の既定の 404 になる
export const loader = defineHandler<Props>(() => pageProps("en"));

export const head = defineHead<Props>((_c, props) => pageHead("en", props));
