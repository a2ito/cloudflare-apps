import { VariantForm } from "@/components/variant-form";
import type { Props } from "./edit.server";

export default function EditVariantPage({ product, variant }: Props) {
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <p className="text-sm text-zinc-500">{product.name}</p>
        <h1 className="text-xl font-bold">荷姿を編集</h1>
      </div>
      <VariantForm
        productId={product.id}
        unit={product.unit}
        variant={variant}
      />
    </div>
  );
}
