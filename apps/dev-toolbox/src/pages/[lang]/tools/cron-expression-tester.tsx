import AdminLayout from "@/components/admin/AdminLayout";
import CronExpressionTester from "@/components/tools/CronExpressionTester";
import type { Props } from "./cron-expression-tester.server";

export default function Page({ shell, t }: Props) {
  return (
    <AdminLayout shell={shell}>
      <CronExpressionTester t={t} />
    </AdminLayout>
  );
}
