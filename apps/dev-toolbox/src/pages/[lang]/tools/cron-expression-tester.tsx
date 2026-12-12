import CronExpressionTester from "@/components/tools/CronExpressionTester";
import type { Props } from "./cron-expression-tester.server";

export default function Page({ t }: Props) {
  return <CronExpressionTester t={t} />;
}
