import AdminLayout from "@/components/admin/AdminLayout";
import JwtDecoder from "@/components/tools/JwtDecoder";
import type { Props } from "./jwt-decoder.server";

export default function Page({ shell, t }: Props) {
  return (
    <AdminLayout shell={shell}>
      <JwtDecoder t={t} />
    </AdminLayout>
  );
}
