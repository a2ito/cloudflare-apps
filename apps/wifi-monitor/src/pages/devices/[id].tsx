import { Link } from "@void/react";
import { DeleteDeviceButton } from "@/components/delete-device-button";
import { SeriesView } from "@/components/series-view";
import { StatusBadge } from "@/components/status-badge";
import { isOnline } from "@/lib/status";
import { formatAgo, formatDateTime } from "@/lib/time";
import type { Props } from "./[id].server";

export default function DevicePage({
  now: nowMs,
  device,
  network,
  latestSsid,
  series,
}: Props) {
  const now = new Date(nowMs);

  return (
    <main className="mx-auto max-w-3xl space-y-4 px-4 py-6">
      <Link href="/" className="text-sm text-zinc-500 hover:underline">
        ← 一覧
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">{device.name}</h1>
        <StatusBadge online={isOnline(device.lastSeenAt, now)} />
      </div>
      <p className="text-sm text-zinc-500">
        {device.lastSeenAt
          ? `最終受信 ${formatDateTime(new Date(device.lastSeenAt))}（${formatAgo(new Date(device.lastSeenAt), now)}）`
          : "まだ受信していません"}
        {network ? (
          <>
            {" ・ "}
            <Link
              href={`/networks/${network.id}`}
              className="text-sky-700 hover:underline dark:text-sky-400"
            >
              {network.name}
            </Link>
          </>
        ) : latestSsid ? (
          ` ・ SSID ${latestSsid}`
        ) : (
          ""
        )}
      </p>

      <SeriesView series={series} basePath={`/devices/${device.id}`} />

      <DeleteDeviceButton deviceId={device.id} deviceName={device.name} />
    </main>
  );
}
