import AdminLayout from "@/components/admin/AdminLayout";
import SqlFormatter from "@/components/tools/SqlFormatter";
import type { Props } from "./sql-formatter.server";

export default function Page({ shell, t }: Props) {
  return (
    <AdminLayout shell={shell}>
      <SqlFormatter t={t} />
    </AdminLayout>
  );
}
