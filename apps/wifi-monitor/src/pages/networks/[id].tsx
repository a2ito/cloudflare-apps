import { Link } from "@void/react";
import { NetworkNameForm } from "@/components/network-name-form";
import { SeriesView } from "@/components/series-view";
import type { Props } from "./[id].server";

export default function NetworkPage({ network, series }: Props) {
  return (
    <main className="mx-auto max-w-3xl space-y-4 px-4 py-6">
      <Link href="/" className="text-sm text-zinc-500 hover:underline">
        ← 一覧
      </Link>
      <div className="space-y-1">
        <h1 className="text-xl font-bold">{network.name}</h1>
        <p className="text-sm text-zinc-500">
          SSID {network.ssid} ・ このネットワークにつないだ全端末の計測の平均
        </p>
      </div>
      {/* 別のネットワークへ移ったら入力途中の名前を持ち越さないよう key で作り直す */}
      <NetworkNameForm
        key={network.id}
        networkId={network.id}
        name={network.name}
      />

      <SeriesView series={series} basePath={`/networks/${network.id}`} />
    </main>
  );
}
