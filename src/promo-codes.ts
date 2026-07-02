import { Composer, Context } from "grammy";
import { BotContext, isAdmin } from "./bot.ts";
import * as Db from "./db.ts";
import { ObjectId, Long, Int32 } from "mongodb";
import { bold, code, fmt } from "@grammyjs/parse-mode";
import Env from "./env.ts";
import { Conversation, createConversation } from "@grammyjs/conversations";
import { parseCurrency } from "./money.ts";

async function newPromocode(
  conversation: Conversation<BotContext>,
  ctx: Context,
) {
  await ctx.reply("Введите сумму промокода");

  const valueUsdCents = await conversation.form.build(parseCurrency());

  const id = new ObjectId();

  await Db.promo_codes.insertOne({
    _id: id,
    created: new Date(),
    valueUsdCents: new Int32(valueUsdCents),
    redeemed: null,
    redeemerId: null,
  });

  {
    const { text, entities } = fmt`${bold}✅ Готово!${bold}

${code}${id}${code}
${code}t.me/${Env.TELEGRAM_BOT_USERNAME}?start=redeem-code-${id}${code}
${bold}$${(valueUsdCents / 100).toFixed(2)}${bold}`;

    await ctx.reply(text, {
      entities,
    });
  }
}

const composer = new Composer<BotContext>();

composer.command("start", async (ctx, next) => {
  const match = ctx.match.match(/^redeem-code-(.+)$/);

  if (!match) {
    await next();
    return;
  }

  const objectId = ObjectId.createFromHexString(match[1]);
  const promoCode = await Db.promo_codes.findOne({ _id: objectId });

  if (!promoCode) {
    await ctx.reply("Промокод недействителен");
    return;
  }

  if (promoCode.redeemed) {
    await ctx.reply("Промокод уже был использован");
    return;
  }

  await Db.promo_codes.updateOne(
    { _id: objectId },
    {
      $set: {
        redeemed: new Date(),
        redeemerId: Long.fromNumber(ctx.from!.id),
      },
    },
  );

  await Db.user_balances.updateOne(
    { _id: Long.fromNumber(ctx.from!.id) },
    {
      $set: { updated: new Date() },
      $inc: { balanceUsdCents: promoCode.valueUsdCents },
    },
    { upsert: true },
  );

  {
    const { text, entities } = fmt`${bold}✅ Вы активировали промокод!${bold}`;

    await ctx.reply(text, {
      entities,
    });
  }

  await next();
});

composer.use(createConversation(newPromocode));

composer.filter(isAdmin).command("newcode", async (ctx) => {
  const valueUsdCents = parseInt(ctx.match);

  if (isNaN(valueUsdCents)) {
    await ctx.reply("Неправильное число");
    return;
  }

  const id = new ObjectId();

  await Db.promo_codes.insertOne({
    _id: id,
    created: new Date(),
    valueUsdCents: new Int32(valueUsdCents),
    redeemed: null,
    redeemerId: null,
  });

  {
    const { text, entities } = fmt`${bold}✅ Готово!${bold}

${code}${id}${code}
${code}t.me/${Env.TELEGRAM_BOT_USERNAME}?start=redeem-code-${id}${code}
${bold}$${(valueUsdCents / 100).toFixed(2)}${bold}`;

    await ctx.reply(text, {
      entities,
    });
  }
});

export default composer;
