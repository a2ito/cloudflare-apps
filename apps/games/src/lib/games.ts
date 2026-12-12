import type { HeadDescriptor } from "void";

/**
 * ゲームの一覧と、ゲームごとの head（タイトル・アイコン・言語・body の class）。
 *
 * ゲームごとに globals.css が違うので、pages/<name>/layout.tsx でそれぞれ読み込む。
 * 一方 head は layout からは決められない（Void の head は loader の .server.ts か中間層でしか返せない）ため、
 * ここにまとめて src/middleware/game-head.ts が URL から引く。ゲームを足したら GAMES にも足す。
 * トップページの一覧とマニフェストの shortcuts も、ここから作る。
 */
export type Game = {
  /** `/<name>`。pages/<name>/ と public/<name>/ の名前と揃える */
  path: `/${string}`;
  /** 一覧とマニフェストの shortcuts に出す名前 */
  name: string;
  /** トップページの一覧に出す説明 */
  description: string;
  head: {
    lang: "ja" | "en";
    title: string;
    description: string;
    icon: { href: string; type?: string } | undefined;
    /** <body> の class */
    bodyClass: string;
  };
};

export const GAMES: readonly Game[] = [
  {
    path: "/klondike",
    name: "Klondike",
    description: "定番のソリティア。カードをドラッグして並べる",
    head: {
      lang: "en",
      title: "Klondike Solitaire",
      description: "Play Klondike Solitaire online",
      icon: { href: "/klondike/favicon.svg" },
      bodyClass:
        "min-h-screen bg-gray-100 text-gray-900 dark:bg-gray-900 dark:text-gray-100",
    },
  },
  {
    path: "/tetris",
    name: "Tetris",
    description: "落ちてくるブロックを揃えて消す",
    head: {
      lang: "en",
      title: "Tetris",
      description:
        "Classic falling-block puzzle. Clear lines and chase your high score.",
      icon: { href: "/tetris/favicon.svg", type: "image/svg+xml" },
      bodyClass: "antialiased",
    },
  },
  {
    path: "/english-vocabulary-quiz",
    name: "English Vocabulary Quiz",
    description: "英文の意味に合う英単語を 4 択で答える。1 回 10 問",
    head: {
      lang: "en",
      title: "English Vocabulary Quiz",
      description:
        "Pick the English word that matches the meaning. 10 questions per round.",
      // 中身は ico。旧版は type="image/svg+xml" と書いていたが、実際の形式に合わせた
      icon: {
        href: "/english-vocabulary-quiz/favicon.ico",
        type: "image/x-icon",
      },
      bodyClass: "antialiased",
    },
  },
  {
    path: "/ball-bounce",
    name: "BounceLab",
    description: "摩擦や重力を変えながらボールを跳ねさせる物理シミュレーション",
    head: {
      lang: "en",
      title: "BounceLab",
      description:
        "A 2D physics playground. Bounce balls and tweak friction and gravity in real time.",
      icon: { href: "/ball-bounce/favicon.svg", type: "image/svg+xml" },
      bodyClass: "antialiased",
    },
  },
  {
    path: "/2048",
    name: "2048",
    description:
      "同じ数字のタイルをくっつけて 2048 を目指す。スワイプでも遊べる",
    head: {
      lang: "ja",
      title: "2048",
      description: "同じ数字のタイルをくっつけて 2048 を目指すパズル",
      icon: { href: "/2048/favicon.svg" },
      bodyClass: "min-h-dvh antialiased",
    },
  },
  {
    path: "/minesweeper",
    name: "マインスイーパー",
    description: "数字を手がかりに地雷を避けてマスを開ける。長押しで旗",
    head: {
      lang: "ja",
      title: "マインスイーパー",
      description: "数字を手がかりに地雷を避けてマスを開けるパズル",
      icon: { href: "/minesweeper/favicon.svg" },
      bodyClass: "min-h-dvh antialiased",
    },
  },
  {
    path: "/hexspin",
    name: "Hexspin",
    description: "六角形のタイルを 3 枚ずつ回して、同じ色の三角形を作って消す",
    head: {
      lang: "ja",
      title: "Hexspin",
      description:
        "六角形のタイルを 3 枚ずつ回して、同じ色の三角形を作って消すパズル",
      icon: { href: "/hexspin/favicon.svg" },
      bodyClass: "min-h-dvh antialiased",
    },
  },
  {
    path: "/snake",
    name: "Snake",
    description: "餌を食べて伸びる蛇を、壁と自分にぶつけないように操る",
    head: {
      lang: "ja",
      title: "Snake",
      description: "餌を食べて伸びていく蛇を、壁と自分にぶつけないように操る",
      icon: { href: "/snake/favicon.svg" },
      bodyClass: "min-h-dvh antialiased",
    },
  },
];

const SITE_NAME = "a2ito games";
const SITE_DESCRIPTION = "ブラウザですぐ遊べる小さなゲーム集";

/** iOS のホーム画面用アイコン。ゲームごとの favicon と並べて使う */
const APPLE_TOUCH_ICON = {
  rel: "apple-touch-icon",
  href: "/icons/apple-touch-icon.png",
  sizes: "180x180",
};

/**
 * どのページからホーム画面に追加しても同じ名前になるよう、全ページに入れる。
 * マニフェストへの <link> は void.config.ts の head にある。
 */
const PWA_META: NonNullable<HeadDescriptor["meta"]> = [
  { name: "application-name", content: SITE_NAME },
  // iOS はマニフェストの display を見ないため、こちらで単独起動を指定する
  { name: "mobile-web-app-capable", content: "yes" },
  { name: "apple-mobile-web-app-capable", content: "yes" },
  { name: "apple-mobile-web-app-title", content: SITE_NAME },
  { name: "apple-mobile-web-app-status-bar-style", content: "default" },
];

const PORTAL_HEAD: HeadDescriptor = {
  title: SITE_NAME,
  meta: [{ name: "description", content: SITE_DESCRIPTION }, ...PWA_META],
  link: [
    {
      rel: "icon",
      href: "/icons/favicon-32.png",
      sizes: "32x32",
      type: "image/png",
    },
    {
      rel: "icon",
      href: "/icons/icon-192.png",
      sizes: "192x192",
      type: "image/png",
    },
    APPLE_TOUCH_ICON,
  ],
  htmlAttrs: { lang: "ja" },
};

const gameHead = ({ head }: Game): HeadDescriptor => ({
  title: head.title,
  meta: [{ name: "description", content: head.description }, ...PWA_META],
  link: [
    ...(head.icon ? [{ rel: "icon", ...head.icon }] : []),
    APPLE_TOUCH_ICON,
  ],
  htmlAttrs: { lang: head.lang },
  bodyAttrs: { class: head.bodyClass },
});

/** `/klondike` と `/klondike/...` はそのゲームのもの。`/klondike2` は含めない */
export const findGame = (pathname: string): Game | undefined =>
  GAMES.find(
    ({ path }) => pathname === path || pathname.startsWith(`${path}/`),
  );

/** URL のパスから、そのページの head の既定値を決める。ゲームでもトップでもなければ undefined */
export const headForPath = (pathname: string): HeadDescriptor | undefined => {
  if (pathname === "/") return PORTAL_HEAD;
  const game = findGame(pathname);
  return game ? gameHead(game) : undefined;
};

/** ホーム画面に追加したときの見た目と起動方法（/manifest.webmanifest） */
export const buildManifest = () => ({
  name: SITE_NAME,
  short_name: "games",
  description: SITE_DESCRIPTION,
  // どのゲームのページから追加しても、起動するとトップページのゲーム一覧が開く
  start_url: "/",
  scope: "/",
  display: "standalone",
  lang: "ja",
  background_color: "#f7f7f5",
  theme_color: "#2f6fdb",
  icons: [
    {
      src: "/icons/icon-192.png",
      sizes: "192x192",
      type: "image/png",
      purpose: "any",
    },
    {
      src: "/icons/icon-512.png",
      sizes: "512x512",
      type: "image/png",
      purpose: "any",
    },
    // 端末ごとの形に切り抜かれるため、余白を持たせた版を別に用意する
    {
      src: "/icons/icon-maskable-512.png",
      sizes: "512x512",
      type: "image/png",
      purpose: "maskable",
    },
  ],
  shortcuts: GAMES.map(({ name, path }) => ({ name, url: path })),
});
