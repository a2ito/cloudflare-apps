import WordlePage from "@/components/WordlePage";
import type { Props } from "./ja.server";

export default function Page(props: Props) {
  return <WordlePage {...props} />;
}
