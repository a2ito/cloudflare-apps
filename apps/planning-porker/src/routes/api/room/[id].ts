import { defineHandler } from "void";
import { getDb } from "@/db";
import { getRoomData } from "@/db/queries";

/** ルームの現在の状態（RoomData）を JSON で返す。画面の loader と同じ整形を使う */
export const GET = defineHandler(async (c) => {
  const id = c.req.param("id") ?? "";
  try {
    const room = await getRoomData(await getDb(), id);
    if (!room) return c.json({ error: "Room not found" }, 404);
    return c.json(room);
  } catch (err) {
    console.error("[GET /api/room/:id]", err);
    return c.json({ error: "Internal Server Error" }, 500);
  }
});
