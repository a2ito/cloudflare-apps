import type { SettlementParticipant, SettlementResult } from "./settlement";

/**
 * グループ 1 件ぶんの、画面に渡す形。公開ページと管理画面で共通。
 * loader の戻り値はブラウザに渡る（SSR の埋め込みと JSON 取得）ので、画面に要る列だけを持つ。
 * DB の行をそのまま返さない。
 */
export type GroupView = {
  group: { id: string; name: string; currency: string; createdAt: Date };
  members: { id: string; name: string }[];
  /** 新しい順 */
  expenses: {
    id: string;
    payerId: string;
    amount: number;
    currency: string;
    description: string;
    createdAt: Date;
    /** 精算通貨での額。レートが無い外貨の立替は null */
    baseAmount: number | null;
    participants: SettlementParticipant[];
  }[];
  rates: {
    currency: string;
    rate: string | null;
    rateSource: "auto" | "manual";
    rateDate: string | null;
  }[];
  settlement: SettlementResult;
};
