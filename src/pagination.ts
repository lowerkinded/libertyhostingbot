import { BotContext } from "./bot.ts";
import { MenuRange } from "@grammyjs/menu";

export const generatePagination =
  (
    menuName: string,
    pageSize: number,
    countContent: (ctx: BotContext) => Promise<number>,
  ) =>
  async (ctx: BotContext, range: MenuRange<BotContext>) => {
    if (
      (await countContent(ctx)) / pageSize > 1 ||
      ctx.session.menuPageNumbers[menuName] > 0
    ) {
      range
        .row()
        .text(
          (ctx) => (ctx.session.menuPageNumbers[menuName] > 0 ? "⬅️" : " "),
          (ctx) => {
            const pageNumber = ctx.session.menuPageNumbers[menuName] ?? 0;

            if (pageNumber > 0) {
              ctx.session.menuPageNumbers[menuName] = pageNumber - 1;
              ctx.menu.update();
            }
          },
        )
        .text((ctx) => `${ctx.session.menuPageNumbers[menuName] ?? 0}`)
        .text(
          async (ctx) => {
            const pageNumber = ctx.session.menuPageNumbers[menuName] ?? 0;
            const pageCount = (await countContent(ctx)) / pageSize;

            if (pageNumber + 1 <= pageCount) {
              return "➡️";
            } else {
              return " ";
            }
          },
          async (ctx) => {
            const pageNumber = ctx.session.menuPageNumbers[menuName] ?? 0;
            const pageCount = (await countContent(ctx)) / pageSize;

            if (pageNumber + 1 <= pageCount) {
              ctx.session.menuPageNumbers[menuName] = pageNumber + 1;
              ctx.menu.update();
            }
          },
        )
        .row();
    }
  };
