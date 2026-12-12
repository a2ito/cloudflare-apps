import SqlFormatter from "@/components/tools/SqlFormatter";
import type { Props } from "./sql-formatter.server";

export default function Page({ t }: Props) {
  return <SqlFormatter t={t} />;
}
