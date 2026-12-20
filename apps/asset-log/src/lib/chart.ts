/** グラフの縦軸の目盛り。きりのよい間隔（1・2・5 × 10 のべき）で、値の範囲を覆う */
export function niceTicks(
  min: number,
  max: number,
  count = 4,
): { min: number; max: number; ticks: number[] } {
  if (min === max) {
    // 全部同じ値でも線が上下の端に貼り付かないよう、前後に幅を取る
    const pad = Math.abs(min) * 0.1 || 1;
    return niceTicks(min - pad, max + pad, count);
  }
  const rough = (max - min) / count;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step =
    [1, 2, 5, 10].map((m) => m * power).find((s) => s >= rough) ?? 10 * power;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(v);
  return { min: lo, max: hi, ticks };
}

/**
 * 折れ線の SVG のパス。値の無い点（null）で線を切る。
 * x は点の順番で等間隔に置く（月ごとの推移なので）。
 */
export function linePath(
  values: readonly (number | null)[],
  x: (index: number) => number,
  y: (value: number) => number,
): string {
  let path = "";
  let drawing = false;
  values.forEach((value, index) => {
    if (value === null) {
      drawing = false;
      return;
    }
    path += `${drawing ? "L" : "M"}${x(index).toFixed(1)} ${y(value).toFixed(1)}`;
    drawing = true;
  });
  return path;
}
