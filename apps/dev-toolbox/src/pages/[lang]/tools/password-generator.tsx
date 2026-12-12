import AdminLayout from "@/components/admin/AdminLayout";
import PasswordGenerator from "@/components/tools/PasswordGenerator";
import type { Props } from "./password-generator.server";

export default function Page({ shell, t }: Props) {
  return (
    <AdminLayout shell={shell}>
      <PasswordGenerator t={t} />
    </AdminLayout>
  );
}
