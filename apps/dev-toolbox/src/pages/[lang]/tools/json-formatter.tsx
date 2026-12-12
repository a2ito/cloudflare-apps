import JsonFormatter from "@/components/tools/JsonFormatter";
import type { Props } from "./json-formatter.server";

export default function Page({ t }: Props) {
  return <JsonFormatter t={t} />;
}
