import { RecordForm } from "@/components/record-form";
import type { Props } from "./edit.server";

export default function EditRecordPage({
  product,
  record,
  stores,
  today,
}: Props) {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <p className="text-sm text-zinc-500">{product.name}</p>
        <h1 className="text-xl font-bold">価格の記録を編集</h1>
      </div>
      <RecordForm
        target={{
          url: "/products/[id]/records/[recordId]/edit?updateRecord",
          params: { id: String(product.id), recordId: String(record.id) },
        }}
        productId={product.id}
        stores={stores}
        today={today}
        record={record}
      />
    </div>
  );
}
