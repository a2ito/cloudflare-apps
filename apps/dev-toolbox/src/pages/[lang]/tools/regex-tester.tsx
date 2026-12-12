import RegexTester from "@/components/tools/RegexTester";
import type { Props } from "./regex-tester.server";

export default function Page({ t }: Props) {
  return <RegexTester t={t} />;
}
