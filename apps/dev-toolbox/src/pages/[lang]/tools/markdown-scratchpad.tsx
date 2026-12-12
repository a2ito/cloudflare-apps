import MarkdownScratchpad from "@/components/tools/MarkdownScratchpad";
import type { Props } from "./markdown-scratchpad.server";

export default function Page({ t }: Props) {
  return <MarkdownScratchpad t={t} />;
}
