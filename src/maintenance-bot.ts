import Env from "./env.ts";
import { Bot, InlineKeyboard } from "grammy";
import { bold, fmt } from "@grammyjs/parse-mode";
import legal from "./legal.ts";

const bot = new Bot(Env.TELEGRAM_BOT_TOKEN);

bot.use(legal);

bot.on("message", async (ctx) => {
  const { text, entities } =
    fmt`${bold}🚧 Над ботом ведутся технические работы.${bold}`;

  await ctx.reply(text, {
    entities,
    reply_markup: new InlineKeyboard().url(
      "💬 Связь с техподдержкой",
      "tg://resolve?domain=libertyhostingsupport",
    ),
  });
});

console.log("Starting bot");

await bot.start();
