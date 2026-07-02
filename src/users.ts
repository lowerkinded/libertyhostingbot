import * as Db from "./db.ts";
import { BotContext } from "./bot.ts";
import { Composer, Context, InlineKeyboard, Keyboard } from "grammy";
import { Long } from "mongodb";
import Env from "./env.ts";
import { code, fmt } from "@grammyjs/parse-mode";
import { Conversation, createConversation } from "@grammyjs/conversations";
import { external } from "./bson.ts";

async function broadcast(conversation: Conversation<BotContext>, ctx: Context) {
  await ctx.reply("Напишите сообщение");

  const message = await conversation.waitFor("msg");

  await message.copyMessage(ctx.chatId!);

  await ctx.reply("Все верно?", {
    reply_markup: new Keyboard()
      .text("Да")
      .primary()
      .row()
      .text("Нет")
      .oneTime()
      .resized(),
  });

  const yesno = await conversation.form.select(["Да", "Нет"]);

  if (yesno === "Нет") {
    await ctx.reply("Отмена рассылки", {
      reply_markup: { remove_keyboard: true },
    });
    return;
  }

  const users = Db.users.find({});

  let success = 0;
  let failure = 0;

  for await (const user of users) {
    try {
      await message.copyMessage(user._id.toNumber());
      success += 1;
    } catch {
      failure += 1;
    }
  }

  await ctx.reply(`Доставлено: ${success}\nНе доставлено: ${failure}`, {
    reply_markup: { remove_keyboard: true },
  });
}

async function viewAs(conversation: Conversation<BotContext>, ctx: Context) {
  const viewAs = await external(conversation, (ctx) =>
    Db.view_as.findOne({
      _id: Long.fromNumber(ctx.realUser!.id),
    }),
  );

  if (viewAs) {
    await external(conversation, (ctx) =>
      Db.view_as.deleteOne({
        _id: Long.fromNumber(ctx.realUser!.id),
      }),
    );

    await ctx.reply("Просмотр выключен");
    return;
  }

  await ctx.reply("Введите идентификатор пользователя");

  const identifier = await conversation.form.text();

  let user;

  if (identifier.startsWith("@")) {
    user = await external(conversation, () =>
      Db.users.findOne({
        "telegramUser.username": identifier.slice(1),
      }),
    );
  }

  if (!isNaN(parseInt(identifier))) {
    user = await external(conversation, () =>
      Db.users.findOne({ _id: Long.fromString(identifier) }),
    );
  }

  if (!user) {
    await ctx.reply("Пользовать не найден");
    return;
  }

  await external(conversation, () =>
    Db.view_as.updateOne(
      { _id: Long.fromNumber(ctx.from!.id) },
      { $set: { viewAsUserId: user._id } },
      { upsert: true },
    ),
  );

  await ctx.reply("Просмотр включен");
}

async function fetchUser(conversation: Conversation<BotContext>, ctx: Context) {
  await ctx.reply("Введите идентификатор пользователя");

  const identifier = await conversation.form.text();

  let user;

  if (identifier.startsWith("@")) {
    user = await external(conversation, () =>
      Db.users.findOne({
        "telegramUser.username": identifier.slice(1),
      }),
    );
  }

  if (!isNaN(parseInt(identifier))) {
    user = await external(conversation, () =>
      Db.users.findOne({ _id: Long.fromString(identifier) }),
    );
  }

  if (!user) {
    await ctx.reply("Пользовать не найден");
    return;
  }

  {
    const { text, entities } = fmt`🆔 ${code}${user.telegramUser.id}${code}
1️⃣ ${code}${user.telegramUser.first_name}${code}
2️⃣ ${user.telegramUser.last_name ? fmt`${code}${user.telegramUser.last_name}${code}` : "-"}
#️⃣ ${user.telegramUser.username ? fmt`@${user.telegramUser.username}` : "-"}`;

    try {
      await ctx.reply(text, {
        entities,
        reply_markup: new InlineKeyboard().url(
          "Профиль",
          `tg://user?id=${user.telegramUser.id}`,
        ),
      });
    } catch {
      await ctx.reply(text, {
        entities,
      });
    }
  }
}

const composer = new Composer<BotContext>();

composer.use(createConversation(broadcast));
composer.use(createConversation(viewAs));
composer.use(createConversation(fetchUser));

composer.use(async (ctx, next) => {
  ctx.isNewUser = false;

  if (ctx.from) {
    const now = new Date();

    const update = await Db.users.updateOne(
      { _id: Long.fromNumber(ctx.from.id) },
      {
        $set: {
          _id: Long.fromNumber(ctx.from.id),
          updated: now,
          telegramUser: ctx.from,
        },
        $setOnInsert: { created: now },
      },
      { upsert: true },
    );

    if (update.upsertedId) {
      ctx.isNewUser = true;

      const { text, entities } = fmt`🆔 ${code}${ctx.from.id}${code}
1️⃣ ${code}${ctx.from.first_name}${code}
2️⃣ ${ctx.from.last_name ? fmt`${code}${ctx.from.last_name}${code}` : "-"}
#️⃣ ${ctx.from.username ? fmt`@${ctx.from.username}` : "-"}`;

      try {
        await ctx.api.sendMessage(Env.USER_LOG_CHAT_ID, text, {
          entities,
          reply_markup: new InlineKeyboard().url(
            "Профиль",
            `tg://user?id=${ctx.from.id}`,
          ),
        });
      } catch {
        await ctx.api.sendMessage(Env.USER_LOG_CHAT_ID, text, {
          entities,
        });
      }
    }
  }

  await next();
});

composer.use(async (ctx, next) => {
  if (!ctx.from) {
    await next();
    return;
  }

  ctx.realUser = { ...ctx.from };

  const viewAs = await Db.view_as.findOne({
    _id: Long.fromNumber(ctx.from.id),
  });

  if (!viewAs) {
    await next();
    return;
  }

  const user = await Db.users.findOne({ _id: viewAs.viewAsUserId });

  if (!user) {
    throw new Error(`Unknown view as id ${viewAs.viewAsUserId}`);
  }

  Object.assign(ctx.from, user.telegramUser);

  await next();
});

export default composer;
