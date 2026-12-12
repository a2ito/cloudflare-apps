import Scratchpad from "@/components/tools/Scratchpad";
import type { Props } from "./scratchpad.server";

export default function Page({ t }: Props) {
  return <Scratchpad t={t} />;
}
