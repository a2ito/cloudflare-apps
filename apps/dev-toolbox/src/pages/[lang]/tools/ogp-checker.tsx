import AdminLayout from "@/components/admin/AdminLayout";
import OgpChecker from "@/components/tools/OgpChecker";
import type { Props } from "./ogp-checker.server";

export default function Page({ shell, t }: Props) {
  return (
    <AdminLayout shell={shell}>
      <OgpChecker t={t} />
    </AdminLayout>
  );
}
