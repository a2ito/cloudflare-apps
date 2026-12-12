import type { defineHandler } from "void";

/** loader・ページアクションに渡る context */
export type HandlerContext = Parameters<Parameters<typeof defineHandler>[0]>[0];
