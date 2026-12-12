import type { InferProps } from "void";
import { pageHead, toolLoader } from "@/server/pages";

export type Props = InferProps<typeof loader>;

export const loader = toolLoader("jwt-decoder");
export const head = pageHead;
