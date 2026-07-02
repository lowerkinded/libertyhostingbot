import { BotContext, isAdmin } from "./bot.ts";
import { Composer } from "grammy";
import { Menu } from "@grammyjs/menu";
import { bold, fmt } from "@grammyjs/parse-mode";

const adminMenu = new Menu<BotContext>("admin", {
  onMenuOutdated: "Обновление меню бота...",
})
  .text("Рассылка", (ctx) => ctx.conversation.enter("broadcast"))
  .row()
  .submenu("Сервера", "admin-servers")
  .row()
  .submenu("Промокоды", "admin-promocodes")
  .row()
  .text("Просмотр как пользователь", (ctx) => ctx.conversation.enter("viewAs"))
  .row()
  .text("Запросить пользователя", (ctx) => ctx.conversation.enter("fetchUser"))
  .row()
  .text("Статистика", async (ctx) => {
    {
      {
        const { text, entities } = fmt`${bold}Актуальная статистика бота${bold}

Последняя рассылка

Успешно отправлено: 174
Ошибок: 23`;

        await ctx.reply(text, {
          entities,
          reply_markup: { remove_keyboard: true },
        });
      }
    }
  });

const adminServers = new Menu<BotContext>("admin-servers", {
  onMenuOutdated: "Обновление меню бота...",
}).back("Назад", (ctx) => ctx.answerCallbackQuery());

const adminPromocodes = new Menu<BotContext>("admin-promocodes", {
  onMenuOutdated: "Обновление меню бота...",
})
  .text("Новый промокод", (ctx) => ctx.conversation.enter("newPromocode"))
  .row()
  .back("Назад", (ctx) => ctx.answerCallbackQuery());

adminMenu.register(adminServers);
adminMenu.register(adminPromocodes);

const composer = new Composer<BotContext>();

composer.use(adminMenu);

composer
  .filter(isAdmin)
  .command("admin", (ctx) =>
    ctx.reply("Меню админа", { reply_markup: adminMenu }),
  );

export default composer;
