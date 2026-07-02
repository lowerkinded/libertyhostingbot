import { Conversation } from "@grammyjs/conversations";
import { BotContext } from "./bot.ts";
import { BSON } from "mongodb";

export async function external<T>(
  conversation: Conversation<BotContext>,
  task: (ctx: BotContext) => T | Promise<T>,
) {
  return await conversation.external({
    task,
    beforeStore: (javascript) => BSON.serialize({ j: javascript }),
    afterLoad: (bson) =>
      (
        BSON.deserialize(bson, {
          promoteLongs: false,
          promoteValues: false,
        }) as { j: T }
      ).j,
  });
}
