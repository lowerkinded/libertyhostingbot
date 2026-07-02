import {
  Conversation,
  createConversation,
  FormBuilder,
} from "@grammyjs/conversations";
import { BotContext } from "./bot.ts";
import { Composer, Context, InlineKeyboard, Keyboard } from "grammy";
import { bold, fmt } from "@grammyjs/parse-mode";
import { external } from "./bson.ts";
import * as Db from "./db.ts";
import { Int32, Long, ObjectId } from "mongodb";
import CryptoBotAPI from "crypto-bot-api";
import Env from "./env.ts";
import { payOutReferral } from "./referrals.ts";

export const parseCurrency = (
  minimum: number = 0,
): FormBuilder<Context, number> => ({
  validate: (ctx) => {
    let text = ctx.msg?.text;

    if (!text) {
      return { ok: false };
    }

    text = text.replaceAll(/[\s\$\-]/g, "");
    text = text.replaceAll(",", ".");

    if (text.match(/[^0-9\.]/)) {
      return { ok: false };
    }

    let [left, right, more] = text.split(".");

    if (more) {
      return { ok: false };
    }

    if (!right) {
      right = "00";
    }

    if (right.length === 1) {
      right += "0";
    }

    if (right.length > 2) {
      return { ok: false };
    }

    const value = parseInt(left) * 100 + parseInt(right);

    if (isNaN(value)) {
      return { ok: false };
    }

    if (minimum && value < minimum) {
      return { ok: false };
    }

    return { ok: true, value };
  },
});

export async function depositBalance(
  conversation: Conversation<BotContext>,
  ctx: Context,
  minimumUsdCents: number = 0,
) {
  const userBalance = await external(conversation, () =>
    Db.user_balances.findOne({
      _id: Long.fromNumber(ctx.from!.id),
    }),
  );
  const balance = userBalance?.balanceUsdCents?.value ?? 0;

  {
    const { text, entities } = fmt`${bold}💵 Пополнение баланса${bold}

Ваш баланс: ${bold}$${(balance / 100).toFixed(2)}${bold}`
      .concat(
        minimumUsdCents > 0
          ? fmt` (вам не хватает ${bold}$${((minimumUsdCents - balance) / 100).toFixed(2)}${bold})`
          : fmt``,
      )
      .concat(fmt`\n\nВведите сумму пополнения. Минимум — ${bold}$4.00${bold}`);

    await ctx.reply(text, {
      entities,
      reply_markup: new Keyboard([
        ["$4.00"],
        ["$10.00"],
        ["$30.00"],
        ["$75.00"],
      ])
        .resized()
        .oneTime(),
    });
  }

  const amount = await conversation.form.build(parseCurrency(400));

  const methods = [
    "CryptoBot (+3%)",
    "Lolzteam Market",
    "Звёзды Telegram",
    "СБП",
  ];

  {
    const { text, entities } = fmt`${bold}💵 Выберите способ оплаты${bold}

При оплате через CryptoBot добавляется комиссия в ${bold}3%${bold}.`;
    await ctx.reply(text, {
      entities,
      reply_markup: new Keyboard(methods.map((it) => [Keyboard.text(it)]))
        .resized()
        .oneTime(),
    });
  }

  const method = await conversation.form.select(methods);
  const id = await external(conversation, () => new ObjectId());

  if (method === "CryptoBot (+3%)") {
    const invoice = await external(conversation, () =>
      new (CryptoBotAPI as any)(Env.CRYPTO_PAY_TOKEN, "mainnet").createInvoice({
        currencyType: CryptoBotAPI.CurrencyType.Fiat,
        fiat: "USD",
        amount: ((amount * 1.03) / 100).toFixed(2),
        swapTo: "USDT",
        description: "Пополнение баланса",
        paidBtnName: "openBot",
        paidBtnUrl: `https://t.me/${Env.TELEGRAM_BOT_USERNAME}?start=invoice-paid-${id}`,
        allow_comments: false,
        payload: `${id}`,
      }),
    );

    await external(conversation, () =>
      Db.invoices.insertOne({
        _id: id,
        created: new Date(),
        amountUsdCents: new Int32(amount),
        payerId: Long.fromNumber(ctx.from!.id),
        paid: null,
        aborted: null,
        cryptoPay: { invoiceId: Long.fromNumber(invoice.id) },
        lztMarket: null,
        telegram: null,
        platega: null,
      }),
    );

    {
      const { text, entities } = fmt`${bold}💵 Оплатите по ссылке ниже${bold}`;
      await ctx.reply(text, {
        entities,
        reply_markup: new InlineKeyboard()
          .url("CryptoBot", invoice.botPayUrl)
          .primary(),
      });
    }
  }

  if (method === "Lolzteam Market") {
    const { json } = await external(conversation, async () => {
      const res = await fetch("https://prod-api.lzt.market/invoice", {
        method: "POST",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${Env.LZT_MARKET_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          currency: "usd",
          amount: amount / 100,
          payment_id: `${id}`,
          comment: "Пополнение баланса",
          url_success: `https://t.me/${Env.TELEGRAM_BOT_USERNAME}?start=invoice-paid-${id}`,
          url_callback: `${Env.WEBHOOK_BASE_URL}/lzt-market`,
          merchant_id: Env.LZT_MARKET_MERCHANT_ID,
        }),
      });

      const json = await res.json();

      return { res, json };
    });

    const invoice = json.invoice;

    await external(conversation, () =>
      Db.invoices.insertOne({
        _id: id,
        created: new Date(),
        amountUsdCents: new Int32(amount),
        payerId: Long.fromNumber(ctx.from!.id),
        paid: null,
        aborted: null,
        cryptoPay: null,
        lztMarket: { invoiceId: Long.fromNumber(invoice.invoice_id) },
        telegram: null,
        platega: null,
      }),
    );

    {
      const { text, entities } = fmt`${bold}💵 Оплатите по ссылке ниже${bold}`;
      await ctx.reply(text, {
        entities,
        reply_markup: new InlineKeyboard()
          .url("Lolzteam Market", invoice.url)
          .primary(),
      });
    }
  }

  if (method === "Звёзды Telegram") {
    const STARS_PER_DOLLAR = 75;
    const starAmount = Math.ceil((amount / 100) * STARS_PER_DOLLAR);

    const invoice = await ctx.replyWithInvoice(
      "Либерти Хостинг",
      `Пополнение баланса на сумму $${(amount / 100).toFixed(2)}.`,
      id.toString(),
      "XTR",
      [{ label: "Пополнение баланса", amount: starAmount }],
      { start_parameter: "deposit-balance" },
    );

    await external(conversation, () =>
      Db.invoices.insertOne({
        _id: id,
        created: new Date(),
        amountUsdCents: new Int32(amount),
        payerId: Long.fromNumber(ctx.from!.id),
        paid: null,
        aborted: null,
        cryptoPay: null,
        lztMarket: null,
        telegram: {
          chatId: Long.fromNumber(invoice.chat.id),
          messageId: Long.fromNumber(invoice.message_id),
        },
        platega: null,
      }),
    );
  }

  if (method === "СБП") {
    // const { json: rate } = await external(conversation, async () => {
    //   const url = new URL("https://app.platega.io/rates/payment_method_rate");

    //   url.searchParams.append("merchantId", Env.PLATEGA_MERCHANT_ID);
    //   url.searchParams.append("paymentMethod", "2");
    //   url.searchParams.append("currencyFrom", "USDT");
    //   url.searchParams.append("currencyTo", "RUB");

    //   const res = await fetch(url, {
    //     headers: {
    //       Accept: "application/json",
    //       "X-MerchantId": Env.PLATEGA_MERCHANT_ID,
    //       "X-Secret": Env.PLATEGA_SECRET,
    //     },
    //   });

    //   const json = await res.json();

    //   console.log(res, json);

    //   return { res, json };
    // });

    const { json: transaction } = await external(conversation, async () => {
      const res = await fetch("https://app.platega.io/transaction/process", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "X-MerchantId": Env.PLATEGA_MERCHANT_ID,
          "X-Secret": Env.PLATEGA_SECRET,
        },
        body: JSON.stringify({
          paymentMethod: 2,
          paymentDetails: {
            // amount: ((amount / 100) * 1.02) / rate.rate,
            amount: (amount / 100) * 1.02 * 72.0,
            currency: "RUB",
          },
          description: "Пополнения баланса",
          return: `https://t.me/${Env.TELEGRAM_BOT_USERNAME}?start=invoice-paid-${id}`,
          failedUrl: `https://t.me/${Env.TELEGRAM_BOT_USERNAME}`,
          payload: `${id}`,
        }),
      });

      const json = await res.json();

      return { res, json };
    });

    await external(conversation, () =>
      Db.invoices.insertOne({
        _id: id,
        created: new Date(),
        amountUsdCents: new Int32(amount),
        payerId: Long.fromNumber(ctx.from!.id),
        paid: null,
        aborted: null,
        cryptoPay: null,
        lztMarket: null,
        telegram: null,
        platega: { paymentMethod: 2, transactionId: transaction.transactionId },
      }),
    );

    {
      const { text, entities } = fmt`${bold}💵 Оплатите по ссылке ниже${bold}`;
      await ctx.reply(text, {
        entities,
        reply_markup: new InlineKeyboard()
          .url("QR-код СБП", transaction.redirect)
          .primary(),
      });
    }
  }
}

const composer = new Composer<BotContext>();

composer.use(createConversation(depositBalance));

composer.command("start", async (ctx, next) => {
  const match = ctx.match.match(/^invoice-paid-(.+)$/);

  if (!match) {
    await next();
    return;
  }

  const objectId = ObjectId.createFromHexString(match[1]);
  const invoice = await Db.invoices.findOne({ _id: objectId });

  if (!invoice) {
    await ctx.reply("Счет недействителен");
    return;
  }

  if (!invoice.paid) {
    await ctx.reply("Счет еще не был оплачен");
    return;
  }

  if (invoice.payerId.toNumber() !== ctx.from!.id) {
    await ctx.reply("Счет не пренадлежит вашему аккаунту");
    return;
  }

  const userBalance = await Db.user_balances.findOne({
    _id: invoice.payerId,
  });

  {
    const { text, entities } = fmt`${bold}✅ Вы оплатили счет!${bold}

На вашем балансе теперь ${bold}$${(userBalance!.balanceUsdCents.value / 100).toFixed(2)}${bold}.`;

    await ctx.reply(text, {
      entities,
      reply_markup: { remove_keyboard: true },
    });
  }

  await next();
});

composer.preCheckoutQuery(/.*/, (ctx) => ctx.answerPreCheckoutQuery(true));

composer.on("msg:successful_payment", async (ctx) => {
  const payment = ctx.msg.successful_payment;
  const ourId = new ObjectId(payment.invoice_payload);
  const ourInvoice = await Db.invoices.findOne({
    _id: ourId,
  });

  if (!ourInvoice) {
    throw new Error(`Unknown invoice id ${ourId}`);
  }

  await Db.invoices.updateOne(
    { _id: ourInvoice._id },
    { $set: { paid: new Date() } },
  );
  await Db.user_balances.updateOne(
    { _id: ourInvoice.payerId },
    {
      $set: { updated: new Date() },
      $inc: { balanceUsdCents: ourInvoice.amountUsdCents },
    },
    { upsert: true },
  );
  await payOutReferral(ourInvoice.payerId, ourInvoice.amountUsdCents);
  const userBalance = await Db.user_balances.findOne({
    _id: ourInvoice.payerId,
  });

  {
    const { text, entities } = fmt`${bold}✅ Вы оплатили счет!${bold}

На вашем балансе теперь ${bold}$${(userBalance!.balanceUsdCents.value / 100).toFixed(2)}${bold}.`;

    await ctx.reply(text, {
      entities,
    });
  }
});

export default composer;
