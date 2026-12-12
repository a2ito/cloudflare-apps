import type { Db } from "@/db";
import { getSeries, type SeriesTarget } from "@/db/queries";
import { RANGES, type RangeKey } from "@/lib/limits";

/** 画面（SeriesView）に渡す計測の推移。持ち主の id などは含めない */
export type SeriesData = {
  rangeKey: RangeKey;
  /** 表示する期間（UNIX 秒）。「いま」は loader で決めて渡す（SSR とハイドレーションでずれないように） */
  from: number;
  to: number;
  points: {
    t: number;
    rssi: number | null;
    latencyMs: number | null;
    packetLossPct: number | null;
    downloadMbps: number | null;
    txRateMbps: number | null;
  }[];
};

/**
 * 端末・ネットワークの計測を、期間ごとの区間平均にして返す。
 * target が持ち主のものかは呼び出し側で確かめておく。
 */
export async function loadSeries(
  db: Db,
  target: SeriesTarget,
  rangeKey: RangeKey,
  now: Date,
): Promise<SeriesData> {
  const range = RANGES[rangeKey];
  const to = Math.floor(now.getTime() / 1000);
  const from = to - range.seconds;
  const series = await getSeries(
    db,
    target,
    new Date(from * 1000).toISOString(),
    range.bucketSeconds,
  );
  return {
    rangeKey,
    from,
    to,
    points: series.map((p) => ({
      t: p.t,
      rssi: p.rssi,
      latencyMs: p.latencyMs,
      packetLossPct: p.packetLossPct,
      downloadMbps: p.downloadMbps,
      txRateMbps: p.txRateMbps,
    })),
  };
}
