import { defineHandler } from "void";
import { handleAuthRequest } from "@/server/auth";

/** better-auth の入口（/api/auth/*）。Google のコールバックもここに来る */
export const GET = defineHandler((c) => handleAuthRequest(c.req.raw));
export const POST = defineHandler((c) => handleAuthRequest(c.req.raw));
