import { Composer, InlineKeyboard } from "grammy";
import { BotContext } from "./bot.ts";
import * as Db from "./db.ts";
import { ObjectId, Int32, Long } from "mongodb";
import { bold, fmt } from "@grammyjs/parse-mode";
import { api } from "./telegram.ts";
import Env from "./env.ts";

export async function payOutReferral(
  refereeId: Long,
  refereePaidUsdCents: Int32,
) {
  const referral = await Db.referrals.findOne({
    refereeId,
  });

  if (!referral) {
    return;
  }

  const addBalance = Math.round(refereePaidUsdCents.value * 0.1);

  await Db.user_balances.updateOne(
    { _id: referral.refererId },
    {
      $set: { updated: new Date() },
      $inc: { balanceUsdCents: new Int32(addBalance) },
    },
    { upsert: true },
  );

  await Db.referrals.updateOne(
    { refererId: referral.refererId },
    {
      $set: { updated: new Date() },
      $inc: { refererEarnedUsdCents: new Int32(addBalance) },
    },
    { upsert: true },
  );

  {
    const { text, entities } = fmt`${bold}💸 Реферальная плата!${bold}

Кто-то потратил ${bold}$${(refereePaidUsdCents.value / 100).toFixed(2)}${bold} с вашей реферальной ссылкой. Ваш баланс был пополнен на ${bold}$${(addBalance / 100).toFixed(2)}${bold}.`;

    try {
      await api.sendMessage(referral.refererId.toNumber(), text, {
        entities,
      });
    } catch {}
  }
}

export async function sendInfo(ctx: BotContext) {
  const count = await Db.referrals.countDocuments({
    refererId: Long.fromNumber(ctx.from!.id),
  });
  const aggregation = await Db.referrals
    .aggregate<
      Db.Referrals & {
        totalEarned: Int32;
      }
    >()
    .match({ refererId: Long.fromNumber(ctx.from!.id) })
    .addStage({
      $addFields: { totalEarned: { $sum: "$refererEarnedUsdCents" } },
    })
    .next();

  {
    const { text, entities } = fmt`${bold}🎟️ Реферальная система${bold}

Поделитесь реферальной ссылкой с новым пользователем, чтобы получать ${bold}10% от его трат${bold} на свой баланс.

Вашу ссылку использовали ${bold}${count} раз${bold}.
Ваша ссылка принесла вам ${bold}$${((aggregation?.totalEarned?.value ?? 0) / 100).toFixed(2)}${bold}.`;

    await ctx.reply(text, {
      entities,
      reply_markup: new InlineKeyboard()
        .copyText(
          "Ваша реферальная ссылка",
          `https://t.me/${Env.TELEGRAM_BOT_USERNAME}?start=referral-${ctx.from!.id}`,
        )
        .primary(),
    });
  }
}

const composer = new Composer<BotContext>();

composer.command("start", async (ctx, next) => {
  const match = ctx.match.match(/^referral-(.+)$/);

  if (!match) {
    await next();
    return;
  }

  if (!ctx.isNewUser) {
    // must be new user
    await next();
    return;
  }

  const refererId = Long.fromString(match[1]);

  if (refererId.toNumber() === ctx.from!.id) {
    // can't be your own referer
    await next();
    return;
  }

  const referer = await Db.users.findOne({ _id: refererId });

  if (!referer) {
    // referer invalid
    await next();
    return;
  }

  const existingReferral = await Db.referrals.findOne({
    refereeId: new Int32(ctx.from!.id),
  });

  if (existingReferral) {
    // referee already taken by a referer
    await next();
    return;
  }

  await Db.referrals.insertOne({
    _id: new ObjectId(),
    created: new Date(),
    updated: new Date(),
    refererId,
    refereeId: Long.fromNumber(ctx.from!.id),
    refererEarnedUsdCents: new Int32(0),
  });

  await next();
});

export default composer;
