import { linePath, niceTicks } from "@/lib/chart";
import { formatCompactYen, formatYen } from "@/lib/money";
import { formatMonthShort } from "@/lib/month";

export type ChartSeries = {
  name: string;
  /** 線の色（Tailwind の stroke-* と、凡例の bg-*） */
  stroke: string;
  swatch: string;
  values: readonly (number | null)[];
  dashed?: boolean;
};

const WIDTH = 640;
const HEIGHT = 240;
const PAD = { top: 12, right: 12, bottom: 28, left: 56 };

/**
 * 月ごとの推移の折れ線。ライブラリを入れず SVG で描く（Worker のバンドルを軽くするため）。
 * 横幅に合わせて伸び縮みし、文字が潰れないよう縦横比は保つ。
 */
export function LineChart({
  months,
  series,
  label,
}: {
  months: readonly string[];
  series: readonly ChartSeries[];
  /** 読み上げ用の説明 */
  label: string;
}) {
  const all = series.flatMap((s) =>
    s.values.filter((v): v is number => v !== null),
  );
  if (months.length === 0 || all.length === 0) return null;

  const { min, max, ticks } = niceTicks(Math.min(...all), Math.max(...all));
  const innerWidth = WIDTH - PAD.left - PAD.right;
  const innerHeight = HEIGHT - PAD.top - PAD.bottom;
  const x = (index: number) =>
    PAD.left +
    (months.length === 1
      ? innerWidth / 2
      : (innerWidth * index) / (months.length - 1));
  const y = (value: number) =>
    PAD.top + innerHeight - ((value - min) / (max - min)) * innerHeight;
  // 月が多いと目盛りの文字が重なるので、6 つ前後に間引く
  const labelEvery = Math.max(1, Math.ceil(months.length / 6));
  const last = months.length - 1;

  return (
    <figure className="space-y-2">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={label}
        className="h-auto w-full"
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={PAD.left}
              x2={WIDTH - PAD.right}
              y1={y(tick)}
              y2={y(tick)}
              className="stroke-zinc-200 dark:stroke-zinc-800"
            />
            <text
              x={PAD.left - 8}
              y={y(tick)}
              textAnchor="end"
              dominantBaseline="middle"
              className="fill-zinc-500 text-[13px]"
            >
              {formatCompactYen(tick)}
            </text>
          </g>
        ))}
        {months.map((month, index) =>
          index % labelEvery === 0 || index === last ? (
            <text
              key={month}
              x={x(index)}
              y={HEIGHT - 8}
              // 両端の目盛りは枠の外にはみ出さないよう、内側に寄せる
              textAnchor={
                months.length === 1
                  ? "middle"
                  : index === 0
                    ? "start"
                    : index === last
                      ? "end"
                      : "middle"
              }
              className="fill-zinc-500 text-[13px]"
            >
              {formatMonthShort(month)}
            </text>
          ) : null,
        )}
        {series.map((s) => (
          <g key={s.name}>
            <path
              d={linePath(s.values, x, y)}
              fill="none"
              strokeWidth={2.5}
              strokeLinejoin="round"
              strokeDasharray={s.dashed ? "6 5" : undefined}
              className={s.stroke}
            />
            {/* 点が 1 つしか無い月でも見えるよう、点も打つ */}
            {s.values.map((v, index) =>
              v === null ? null : (
                <circle
                  key={months[index]}
                  cx={x(index)}
                  cy={y(v)}
                  r={3}
                  className={`${s.stroke} fill-white dark:fill-zinc-950`}
                  strokeWidth={2}
                >
                  <title>{`${months[index]} ${s.name} ${formatYen(v)}`}</title>
                </circle>
              ),
            )}
          </g>
        ))}
      </svg>
      {series.length > 1 && (
        <figcaption className="flex flex-wrap gap-4 text-xs text-zinc-500">
          {series.map((s) => (
            <span key={s.name} className="inline-flex items-center gap-1.5">
              <span className={`inline-block h-2 w-4 rounded-sm ${s.swatch}`} />
              {s.name}
            </span>
          ))}
        </figcaption>
      )}
    </figure>
  );
}
