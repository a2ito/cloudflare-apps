import WordlePage from "@/components/WordlePage";
import type { Props } from "./en.server";

export default function Page(props: Props) {
  return <WordlePage {...props} />;
}
