import { Composer } from "grammy";
import { BotContext } from "./bot.ts";
import { bold, fmt, link } from "@grammyjs/parse-mode";
import { Menu, MenuRange } from "@grammyjs/menu";
import * as Db from "./db.ts";
import { Long } from "mongodb";
import { sendInfo } from "./referrals.ts";

export const root = new Menu<BotContext>("root", {
  onMenuOutdated: "Обновление меню бота...",
})
  .dynamic(async (ctx) => {
    const servers = await Db.servers.countDocuments({
      ownerId: Long.fromNumber(ctx.from!.id),
      deleted: null,
    });

    if (servers === 0) {
      return new MenuRange<BotContext>().text("🛒 Купить сервер", (ctx) =>
        ctx.conversation.enter("buyServer"),
      );
    } else {
      return new MenuRange<BotContext>().submenu(
        `🖥️ Мои сервера (${servers})`,
        "myServers",
      );
    }
  })
  .row()
  .text(
    async (ctx) => {
      const userBalance = await Db.user_balances.findOne({
        _id: Long.fromNumber(ctx.from!.id),
      });

      if (!userBalance || userBalance.balanceUsdCents.value === 0) {
        return "💵 Пополнить баланс";
      }

      return `💵 Баланс: $${(userBalance.balanceUsdCents.value / 100).toFixed(2)}`;
    },
    (ctx) => ctx.conversation.enter("depositBalance"),
  )
  .row()
  .text("🎟️ Реферальная ссылка", sendInfo)
  .row()
  .url("💬 Связь с техподдержкой", "tg://resolve?domain=libertyhostingsupport");

const composer = new Composer<BotContext>();

composer.use(root);

composer.command("start", async (ctx, next) => {
  {
    const { text, entities } = fmt`${bold}🖥️ Либерти Хостинг${bold}

Либерти — это хостинг-провайдер, сосредоточенный на выгодных предложениях и вашей анонимности. Наш бот позволяет управлять вашими серверами 24/7. Поднимите сервер сегодня всего за 10 минут.

Пользуясь ботом Либерти Хостинг, вы соглашаетесь с пользовательским соглашением /terms и политикой конфиденциальности /privacy.

${link("tg://resolve?domain=libertyhostingsupport")}💬 Техподдержка отвечает на любые вопросы${link}.`;

    await ctx.reply(text, {
      entities,
      reply_markup: { remove_keyboard: true },
    });
  }

  {
    const { text, entities } = fmt`${bold}⚙️ Панель управления${bold}`;

    await ctx.reply(text, {
      entities,
      reply_markup: root,
    });
  }

  await next();
});

export default composer;
