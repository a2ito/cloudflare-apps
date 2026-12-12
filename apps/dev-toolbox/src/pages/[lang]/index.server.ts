import type { InferProps } from "void";
import { homeLoader, pageHead } from "@/server/pages";

export type Props = InferProps<typeof loader>;

export const loader = homeLoader;
export const head = pageHead;
