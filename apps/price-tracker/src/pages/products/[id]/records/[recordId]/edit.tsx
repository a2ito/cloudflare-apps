import { RecordForm } from "@/components/record-form";
import { formatPackage } from "@/lib/price";
import type { Props } from "./edit.server";

export default function EditRecordPage({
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
        <h1 className="text-xl font-bold">価格記録を編集</h1>
      </div>
      <RecordForm
        productId={product.id}
        variantId={variant.id}
        unit={product.unit}
        variant={variant}
        stores={stores}
        record={record}
      />
    </div>
  );
}
