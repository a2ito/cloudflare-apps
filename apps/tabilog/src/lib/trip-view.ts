/**
 * 画面（ブラウザ）へ渡す形。drizzle の行をそのまま返すと、作成者の id（created_by / author_id）などの
 * 内部の列が SSR の埋め込み JSON と JSON 取得でブラウザに渡るので、画面に要る列だけを持つ。
 * 詰め替えは src/server/views.ts。env にも drizzle にも触れないので、画面のコンポーネントからも読める。
 */

export type CurrencyView = { code: string; rateToJpy: number };
export type AreaView = { id: number; name: string };

/** 旅行一覧のカード */
export type TripCardView = {
  id: number;
  name: string;
  startDate: string | null;
  endDate: string | null;
  entryCount: number;
  /** 記録ごとの金額と通貨。合計の出し方は表示側（lib/money）に任せる */
  amounts: { minor: number; currency: string }[];
  currencies: CurrencyView[];
};

/** 旅行そのもの（旅行ページ・編集フォーム・記録のフォームが使う） */
export type TripView = {
  id: number;
  name: string;
  startDate: string | null;
  endDate: string | null;
  note: string | null;
  currencies: CurrencyView[];
  areas: AreaView[];
};

/** 旅行ページの記録のカード */
export type EntryCardView = {
  id: number;
  kind: string;
  title: string;
  place: string | null;
  areaId: number | null;
  happenedAt: string;
  rating: number | null;
  commentCount: number;
  amountMinor: number | null;
  amountCurrency: string | null;
  /** 一覧のサムネイル（並び順の先頭の写真）。写真が無ければ null */
  coverSrc: string | null;
};

export type PhotoView = { id: number; src: string; downloadName: string };

/** 記録の詳細・編集フォーム */
export type EntryView = {
  id: number;
  tripId: number;
  kind: string;
  title: string;
  place: string | null;
  mapUrl: string | null;
  areaId: number | null;
  amountMinor: number | null;
  amountCurrency: string | null;
  rating: number | null;
  note: string | null;
  happenedAt: string;
  createdAt: string;
  updatedAt: string;
  /** 記録した人の表示名（無ければメールアドレス） */
  authorName: string;
  photos: PhotoView[];
};

export type CommentView = {
  id: number;
  parentId: number | null;
  body: string;
  createdAt: string;
  authorName: string;
  authorImage: string | null;
  /** 自分が書いたコメントか（削除ボタンを出すかどうか）。書いた人の id そのものは渡さない */
  isMine: boolean;
};
