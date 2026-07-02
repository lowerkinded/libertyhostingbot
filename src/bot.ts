import Env from "./env.ts";
import { Bot, Context, SessionFlavor, session } from "grammy";
import { ConversationFlavor, conversations } from "@grammyjs/conversations";
import * as Db from "./db.ts";
import promoCodes from "./promo-codes.ts";
import start from "./start.ts";
import servers from "./servers.ts";
import money from "./money.ts";
import users from "./users.ts";
import legal from "./legal.ts";
import admin from "./admin.ts";
import referrals from "./referrals.ts";
import { MongoDBAdapter } from "@grammyjs/storage-mongodb";
import { User } from "grammy/types";

export type SessionData = {
  viewServer?: Db.Servers;
  viewServerPlan?: Db.ServerPlans;
  viewServerRegion?: Db.ServerRegions;
  menuPageNumbers: Record<string, number>;
};

export type BotContext = ConversationFlavor<Context> &
  SessionFlavor<SessionData> & { realUser?: User; isNewUser: boolean };

export function isAdmin(ctx: BotContext) {
  return `${ctx.realUser?.id}` === Env.ADMIN_USER_ID;
}

const bot = new Bot<BotContext>(Env.TELEGRAM_BOT_TOKEN);

bot.api.config.use(async (prev, method, payload, signal) => {
  const result = await prev(method, payload, signal);

  if (method === "editMessageReplyMarkup") {
    result.ok = true;
  }

  if (method === "answerCallbackQuery") {
    result.ok = true;
  }

  return result;
});

bot.catch(async (err) => {
  await err.ctx.api.sendMessage(
    Env.ERRORS_CHAT_ID,
    `${err.name}\n\n${err.stack}`,
  );

  try {
    await err.ctx.reply("Возникла неизвестная ошибка");
  } catch {
    console.error("Could not send error reply");
  }
});

bot.use(
  session<SessionData, BotContext>({
    initial: () => ({ menuPageNumbers: {} }),
    storage: new MongoDBAdapter({ collection: Db.grammy_sessions }),
  }),
);

bot.use(async (ctx, next) => {
  try {
    if (!ctx.session.menuPageNumbers) {
      ctx.session.menuPageNumbers = {};
    }
  } catch {}

  await next();
});

bot.use(
  conversations({
    // storage: new MongoDBAdapter({ collection: Db.grammy_conversations }),
  }),
);

bot.use(users);

bot.command("start", async (ctx, next) => {
  ctx.conversation.exitAll();
  await next();
});

bot.use(promoCodes);
bot.use(servers);
bot.use(money);

bot.use(start);
bot.use(legal);
bot.use(referrals);
bot.use(admin);

console.log("Starting bot");

await bot.start();
