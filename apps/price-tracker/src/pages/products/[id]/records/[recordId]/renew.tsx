import { RecordForm } from "@/components/record-form";
import { formatPackage } from "@/lib/price";
import type { Props } from "./renew.server";

export default function RenewRecordPage({
  product,
  record,
  variant,
  stores,
}: Props) {
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <p className="text-sm text-zinc-500">
          {product.name}・
          {formatPackage(variant.amount, variant.count, product.unit)}
        </p>
        <h1 className="text-xl font-bold">{record.store} の価格を更新</h1>
        <p className="text-xs text-zinc-500">
          前回の記録は残したまま、新しい価格を記録します
        </p>
      </div>
      <RecordForm
        productId={product.id}
        variantId={variant.id}
        unit={product.unit}
        variant={variant}
        stores={stores}
        previous={record}
      />
    </div>
  );
}
