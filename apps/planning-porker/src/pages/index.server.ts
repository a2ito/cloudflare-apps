import { defineHandler } from "void";
import { getDb } from "@/db";
import { createRoom } from "@/db/queries";

/** 新しいルームを作って、その画面へ移る */
export const actions = {
  create: defineHandler(async (c) => {
    const id = await createRoom(await getDb());
    return c.redirect(`/room/${id}`);
  }),
};
