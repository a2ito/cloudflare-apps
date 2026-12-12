import AdminLayout from "@/components/admin/AdminLayout";
import RegexTester from "@/components/tools/RegexTester";
import type { Props } from "./regex-tester.server";

export default function Page({ shell, t }: Props) {
  return (
    <AdminLayout shell={shell}>
      <RegexTester t={t} />
    </AdminLayout>
  );
}
