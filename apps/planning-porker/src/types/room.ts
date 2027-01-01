export type RoomData = {
  id: string;
  createdAt: string;
  participants: string[];
  /** 投票を済ませた人の名前 */
  voted: string[];
  /** 票の値。Reveal するまでは空 */
  votes: Record<string, number>;
  revealed: boolean;
};
