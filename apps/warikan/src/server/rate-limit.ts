type Limiter = {
  limit(options: { key: string }): Promise<{ success: boolean }>;
};

/**
 * 回数を数える単位。IPv6 は 1 人が /64 をまるごと持つので、先頭の 64 ビットだけを使う
 * （アドレスを変えながら送られても 1 人として数える）。
 */
export function clientKey(ip: string | undefined): string {
  // Cloudflare を通らない手元の実行では付かない
  if (!ip) return "unknown";
  if (!ip.includes(":")) return ip;
  const [head] = ip.split("::");
  const groups = head === "" ? [] : head.split(":");
  return [...groups, "0", "0", "0", "0"]
    .slice(0, 4)
    .map((g) => g.toLowerCase().replace(/^0+(?=.)/, ""))
    .join(":");
}

/** 送り元ごとの回数の上限に収まっているか */
export async function isWithinRateLimit(
  limiter: Limiter,
  ip: string | undefined,
): Promise<boolean> {
  const { success } = await limiter.limit({ key: clientKey(ip) });
  return success;
}
