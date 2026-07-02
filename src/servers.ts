import { Composer, Context, Keyboard } from "grammy";
import { BotContext } from "./bot.ts";
import { Conversation, createConversation } from "@grammyjs/conversations";
import { bold, code, fmt, link } from "@grammyjs/parse-mode";
import { Menu } from "@grammyjs/menu";
import * as Db from "./db.ts";
import Env from "./env.ts";
import * as VmBackend from "./vm-backend.ts";
import { external } from "./bson.ts";
import { Long, ObjectId } from "mongodb";
import { root } from "./start.ts";
import { depositBalance } from "./money.ts";
import { generatePagination } from "./pagination.ts";

function formatPlanRegion(plan: Db.ServerPlans, region?: Db.ServerRegions) {
  return `${region ? region.regionIcon : "🖥️"} ${plan.vcpus} CPU • ${plan.ramGb} RAM • ${plan.diskGb} GB`;
}

const PAGE_SIZE = 8;

const myServers = new Menu<BotContext>("myServers", {
  onMenuOutdated: "Обновление меню бота...",
})
  .text("🛒 Купить сервер", (ctx) => ctx.conversation.enter("buyServer"))
  .row()
  .dynamic(async (ctx, range) => {
    const servers = Db.servers
      .aggregate<
        Db.Servers & { plan: Db.ServerPlans; region: Db.ServerRegions }
      >()
      .match({
        ownerId: Long.fromNumber(ctx.from!.id),
        deleted: null,
      })
      .lookup({
        from: "server_plans",
        localField: "planId",
        foreignField: "_id",
        as: "plan",
      })
      .unwind("$plan")
      .lookup({
        from: "server_regions",
        localField: "regionId",
        foreignField: "_id",
        as: "region",
      })
      .unwind("$region")
      .sort({ created: 1 })
      .skip((ctx.session.menuPageNumbers["myServers"] ?? 0) * PAGE_SIZE)
      .limit(PAGE_SIZE);

    for await (const server of servers) {
      range
        .text(formatPlanRegion(server.plan, server.region), (ctx) => {
          ctx.session.viewServer = server;
          ctx.session.viewServerPlan = server.plan;
          ctx.session.viewServerRegion = server.region;
          ctx.menu.nav("viewServer");
        })
        .row();
    }
  })
  .dynamic(
    generatePagination("myServers", PAGE_SIZE, (ctx) =>
      Db.servers.countDocuments({
        ownerId: Long.fromNumber(ctx.from!.id),
        deleted: null,
      }),
    ),
  )
  .back("Назад");

const viewServer = new Menu<BotContext>("viewServer", {
  onMenuOutdated: "Обновление меню бота...",
  autoAnswer: false,
})
  .text(
    (ctx) => formatPlanRegion(ctx.session.viewServerPlan!),
    async (ctx) => {
      await ctx.answerCallbackQuery();

      await ctx.reply(
        `<b>${formatPlanRegion(ctx.session.viewServerPlan!, ctx.session.viewServerRegion!)}</b>\n\n${ctx.session.viewServerPlan!.specifications}`,
        { parse_mode: "HTML" },
      );
    },
  )
  .row()
  .text(
    (ctx) =>
      `${ctx.session.viewServerRegion!.regionIcon} ${ctx.session.viewServerRegion!.regionName}`,
    (ctx) => ctx.answerCallbackQuery(),
  )
  .dynamic((ctx, range) => {
    const ip = ctx.session.viewServer!.ipAddress;

    if (ip) {
      range.copyText(`🛜 ${ip}`, ip);
    } else {
      range.text("🚧 Установка...", (ctx) => ctx.answerCallbackQuery());
    }
  })
  .row()
  .text(
    (ctx) => `⏱️ До ${ctx.session.viewServer!.rentedThru.toLocaleDateString()}`,
    (ctx) => ctx.answerCallbackQuery(),
  )
  .text("💳 Продлить", (ctx) =>
    ctx.conversation.enter(
      "extendRent",
      ctx.session.viewServer!._id.toString(),
    ),
  )
  .row()
  .text("🔄 Перезапустить", async (ctx) => {
    if (!ctx.session.viewServer!.deployed) {
      await ctx.answerCallbackQuery({
        text: "Сервер сначала должен установиться.",
        show_alert: true,
      });

      return;
    }

    const power = await VmBackend.getServerPower(ctx.session.viewServer!._id);

    if (power === "reboot") {
      await ctx.answerCallbackQuery({
        text: "Сервер уже перезапускается.",
        show_alert: true,
      });

      return;
    }

    await ctx.answerCallbackQuery({
      text: "Сервер перезапускается.",
      show_alert: true,
    });

    VmBackend.postServerPower(ctx.session.viewServer!._id, "reboot").catch(
      console.error,
    );
  })
  .row()
  .text("⏸️ Остановить", async (ctx) => {
    if (!ctx.session.viewServer!.deployed) {
      await ctx.answerCallbackQuery({
        text: "Сервер сначала должен установиться.",
        show_alert: true,
      });

      return;
    }

    const power = await VmBackend.getServerPower(ctx.session.viewServer!._id);

    if (power === "off") {
      await ctx.answerCallbackQuery({
        text: "Сервер уже остановлен.",
        show_alert: true,
      });

      return;
    }

    await ctx.answerCallbackQuery({
      text: "Сервер останавливается.",
      show_alert: true,
    });

    await VmBackend.postServerPower(ctx.session.viewServer!._id, "off");
  })
  .text("▶️ Запустить", async (ctx) => {
    if (!ctx.session.viewServer!.deployed) {
      await ctx.answerCallbackQuery({
        text: "Сервер сначала должен установиться.",
        show_alert: true,
      });

      return;
    }

    const power = await VmBackend.getServerPower(ctx.session.viewServer!._id);

    if (power === "on") {
      await ctx.answerCallbackQuery({
        text: "Сервер уже запущен.",
        show_alert: true,
      });

      return;
    }

    await ctx.answerCallbackQuery({
      text: "Сервер запускается.",
      show_alert: true,
    });

    await VmBackend.postServerPower(ctx.session.viewServer!._id, "on");
  })
  .row()
  .text("🗑️ Удалить", async (ctx) => {
    if (!ctx.session.viewServer!.deployed) {
      ctx.answerCallbackQuery({
        text: "Сервер сначала должен установиться.",
        show_alert: true,
      });

      return;
    }

    await ctx.answerCallbackQuery();

    ctx.menu.back();
    await ctx.conversation.enter("deleteServer");
  })
  .row()
  .back("Назад", (ctx) => ctx.answerCallbackQuery());

root.register(myServers);
myServers.register(viewServer);

async function buyServer(conversation: Conversation<BotContext>, ctx: Context) {
  const beginning = conversation.checkpoint();

  const chooseContinent = conversation.checkpoint();

  const continentsIn = await external(conversation, () =>
    Db.server_regions
      .aggregate<{
        _id: string;
        icon: string;
        regions: {
          _id: ObjectId;
          name: string;
          icon: string;
          original: Db.ServerRegions;
        }[];
      }>()
      .match({ listPublicly: true })
      .group({
        _id: "$continentName",
        icon: { $addToSet: "$continentIcon" },
        regions: {
          $addToSet: {
            _id: "$_id",
            icon: "$regionIcon",
            name: "$regionName",
            original: "$$ROOT",
          },
        },
      })
      .unwind("$icon")
      .toArray(),
  );

  const continents = continentsIn.map((it) => ({
    text: `${it.icon} ${it._id}`,
    ...it,
  }));

  {
    const { text, entities } = fmt`${bold}1. Выберите континент сервера${bold}`;
    await ctx.reply(text, {
      entities,
      reply_markup: new Keyboard(
        continents.map((it) => [Keyboard.text(it.text)]),
      )
        .resized()
        .oneTime(),
    });
  }

  const continentText = await conversation.form.select(
    continents.map((it) => it.text),
  );
  const continent = continents.find((it) => it.text === continentText)!;
  const regions = continent.regions.map((it) => ({
    text: `${it.icon} ${it.name}`,
    ...it,
  }));

  {
    const { text, entities } = fmt`${bold}2. Выберите регион сервера${bold}`;
    await ctx.reply(text, {
      entities,
      reply_markup: new Keyboard(regions.map((it) => [Keyboard.text(it.text)]))
        .row()
        .text("Назад")
        .resized()
        .oneTime(),
    });
  }

  const regionText = await conversation.form.select([
    ...regions.map((it) => it.text),
    "Назад",
  ]);

  if (regionText === "Назад") {
    await conversation.rewind(chooseContinent);
  }

  const region = regions.find((it) => it.text === regionText)!;

  const plansIn = await external(conversation, () =>
    Db.server_plans
      .find({ availableInRegions: region._id, listPublicly: true })
      .sort({ rentUsdCents: 1 })
      .toArray(),
  );
  const plans = plansIn.map((it) => ({
    ...it,
    text: `${it.vcpus} CPU • ${it.ramGb} RAM • ${it.diskGb} GB – $${(it.rentUsdCents.value / 100).toFixed(2)}`,
  }));

  {
    const { text, entities } = fmt`${bold}3. Выберите тариф сервера${bold}`;
    await ctx.reply(text, {
      entities,
      reply_markup: new Keyboard(plans.map((it) => [Keyboard.text(it.text)]))
        .resized()
        .oneTime(),
    });
  }

  const planText = await conversation.form.select(plans.map((it) => it.text));
  const plan = plans.find((it) => it.text === planText)!;

  await ctx.reply(
    `<b>${formatPlanRegion(plan, region.original)}</b>\n\n${plan.specifications}`,
    { parse_mode: "HTML" },
  );

  const operatingSystems = await external(conversation, () =>
    Db.server_operating_systems.find({}).toArray(),
  );

  {
    const { text, entities } =
      fmt`${bold}4. Выберите операционную систему${bold}\n\nНе знаете, что именно выбрать? Вы можете ${link("tg://resolve?domain=libertyhostingsupport")}обратиться в техподдержку${link}.`;
    await ctx.reply(text, {
      entities,
      reply_markup: new Keyboard(
        operatingSystems.map((it) => [Keyboard.text(it.displayName)]),
      )
        .resized()
        .oneTime(),
    });
  }

  const operatingSystemName = await conversation.form.select(
    operatingSystems.map((it) => it.displayName),
  );

  const durationsIn = await external(conversation, () =>
    Db.server_rent_durations.find({}).toArray(),
  );

  const durations = durationsIn.map((it) => {
    const costUsdCents = Math.round(
      plan.rentUsdCents.value *
        it.months.value *
        (1 - it.discountPercent.value / 100),
    );

    return {
      ...it,
      costUsdCents,
      text: `${it.monthsText} ($${(costUsdCents / 100).toFixed(2)})`,
    };
  });

  {
    const { text, entities } = fmt`${bold}5. Выберите период аренды${bold}`;
    await ctx.reply(text, {
      entities,
      reply_markup: new Keyboard(
        durations.map((it) => [Keyboard.text(it.text)]),
      )
        .resized()
        .oneTime(),
    });
  }

  const durationText = await conversation.form.select(
    durations.map((it) => it.text),
  );
  const duration = durations.find((it) => it.text === durationText)!;

  const userBalance = await external(conversation, () =>
    Db.user_balances.findOne({
      _id: Long.fromNumber(ctx.from!.id),
    }),
  );

  const balanceUsdCents = userBalance?.balanceUsdCents?.value ?? 0;

  if (balanceUsdCents < duration.costUsdCents) {
    await depositBalance(conversation, ctx, duration.costUsdCents);

    return;
  }

  {
    const { text, entities } = fmt`${bold}6. Подтвердите детали аренды${bold}

Тариф: ${bold}${plan.text}${bold}
ОС: ${bold}${operatingSystemName}${bold}
Регион: ${bold}${region.icon} ${region.name}${bold}
Период: ${bold}${duration.monthsText}${bold}

${bold}Итого: $${(duration.costUsdCents / 100).toFixed(2)}${bold}`;
    await ctx.reply(text, {
      entities,
      reply_markup: new Keyboard()
        .text("Заказать сервер")
        .primary()
        .row()
        .text("Выбрать заново")
        .resized()
        .oneTime(),
    });
  }

  const yesno = await conversation.form.select([
    "Заказать сервер",
    "Выбрать заново",
  ]);

  if (yesno === "Выбрать заново") {
    await conversation.rewind(beginning);
  }

  const serverId = await external(conversation, () => new ObjectId());
  const now = await conversation.now();

  await external(conversation, () =>
    Db.user_balances.updateOne(
      { _id: Long.fromNumber(ctx.from!.id) },
      {
        $set: { updated: new Date() },
        $inc: { balanceUsdCents: -duration.costUsdCents },
      },
      { upsert: true },
    ),
  );

  await external(conversation, () =>
    Db.servers.insertOne({
      _id: serverId,
      created: new Date(now),
      ownerId: Long.fromNumber(ctx.from!.id),
      planId: plan._id,
      regionId: region._id,
      rentedFrom: new Date(now),
      rentedThru: new Date(
        now + duration.months.value * 30 * 24 * 60 * 60 * 1000,
      ),
      ipAddress: null,
      deployed: null,
      deleted: null,
    }),
  );

  {
    const { text, entities } = fmt`${bold}✅ Ваш сервер был заказан.${bold}

Ожидайте, пока сервер устанавливается.

Айди сервера: ${code}${serverId}${code}
Ваш айди: ${code}${ctx.from!.id}${code}`;
    await ctx.reply(text, {
      entities,
      reply_markup: { remove_keyboard: true },
    });
  }

  {
    const { text, entities } = fmt`${bold}Поднимается сервер${bold}

Тариф: ${plan.vcpus} CPU ${plan.ramGb} RAM ${plan.diskGb} GB ${code}${plan._id}${code}
ОС: ${code}${operatingSystemName}${code}
Регион: ${region.name} ${code}${region._id}${code}

Сервер: ${code}${serverId}${code}
Период: ${duration.monthsText}
Владелец: ${code}${ctx.from!.id}${code}
Заплачено: ${code}$${(duration.costUsdCents / 100).toFixed(2)}${code}`;

    await ctx.api.sendMessage(Env.SERVER_LOG_CHAT_ID, text, {
      entities,
    });

    await external(conversation, () => VmBackend.deployServer(serverId));
  }
}

async function deleteServer(
  conversation: Conversation<BotContext>,
  ctx: Context,
) {
  const { server, plan, region } = await external(conversation, (ctx) => ({
    server: ctx.session.viewServer!,
    plan: ctx.session.viewServerPlan!,
    region: ctx.session.viewServerRegion!,
  }));

  {
    const { text, entities } = fmt`${bold}❌ Удаление сервера${bold}

Вы уверены, что хотите удалить сервер прямо сейчас?

${region.regionIcon} ${plan.vcpus} CPU • ${plan.ramGb} RAM • ${plan.diskGb} GB
🛜 ${server.ipAddress ?? "-"}
⏱️ Аренда до ${server.rentedThru.toLocaleDateString()}

${bold}Мы не возвращаем деньги за удаленные сервера, даже если было приобретено несколько месяцев аренды заранее!${bold}`;

    await ctx.reply(text, {
      entities,
      reply_markup: new Keyboard()
        .text("Удалить сервер")
        .danger()
        .row()
        .text("Оставить сервер")
        .resized()
        .oneTime(),
    });
  }

  const yesno = await conversation.form.select([
    "Удалить сервер",
    "Оставить сервер",
  ]);

  if (yesno === "Оставить сервер") {
    {
      const { text, entities } = fmt`${bold}Отменено${bold}`;

      await ctx.reply(text, {
        entities,
        reply_markup: { remove_keyboard: true },
      });
    }

    return;
  }

  await external(conversation, async () => {
    await VmBackend.deleteServer(server._id);
  });

  {
    const { text, entities } = fmt`${bold}Сервер был удален${bold}`;

    await ctx.reply(text, {
      entities,
      reply_markup: { remove_keyboard: true },
    });
  }
}

async function extendRent(
  conversation: Conversation<BotContext>,
  ctx: Context,
  serverIdString: string,
) {
  const serverId = new ObjectId(serverIdString);

  const server = await external(conversation, () =>
    Db.servers.findOne({ _id: serverId }),
  );

  if (!server) {
    throw new Error(`No server with id ${serverId}`);
  }

  const plan = await external(conversation, () =>
    Db.server_plans.findOne({ _id: server.planId }),
  );

  if (!plan) {
    throw new Error(`No server plan with id ${server.planId}`);
  }

  const durationsIn = await external(conversation, () =>
    Db.server_rent_durations.find({}).toArray(),
  );

  const durations = durationsIn.map((it) => {
    const costUsdCents = Math.round(
      plan.rentUsdCents.value *
        it.months.value *
        (1 - it.discountPercent.value / 100),
    );

    return {
      ...it,
      costUsdCents,
      text: `${it.monthsText} ($${(costUsdCents / 100).toFixed(2)})`,
    };
  });

  {
    const { text, entities } = fmt`${bold}Продление аренды${bold}

Выберите период продления`;
    await ctx.reply(text, {
      entities,
      reply_markup: new Keyboard(
        durations.map((it) => [Keyboard.text(it.text)]),
      )
        .resized()
        .oneTime(),
    });
  }

  const durationText = await conversation.form.select(
    durations.map((it) => it.text),
  );
  const duration = durations.find((it) => it.text === durationText)!;

  const userBalance = await external(conversation, () =>
    Db.user_balances.findOne({
      _id: Long.fromNumber(ctx.from!.id),
    }),
  );

  const balanceUsdCents = userBalance?.balanceUsdCents?.value ?? 0;

  if (balanceUsdCents < duration.costUsdCents) {
    await depositBalance(conversation, ctx, duration.costUsdCents);

    return;
  }

  {
    const { text, entities } = fmt`${bold}Продление аренды${bold}

Период: ${bold}${duration.monthsText}${bold}
Будет списано: ${bold}$${(duration.costUsdCents / 100).toFixed(2)}${bold}

Подтвердите покупку`;
    await ctx.reply(text, {
      entities,
      reply_markup: new Keyboard()
        .text("ОК")
        .primary()
        .row()
        .text("Отмена")
        .resized()
        .oneTime(),
    });
  }

  const yesno = await conversation.form.select(["ОК", "Отмена"]);

  if (yesno === "Отмена") {
    {
      const { text, entities } = fmt`Отмена продления аренды`;
      await ctx.reply(text, {
        entities,
      });
    }

    return;
  }

  await external(conversation, () =>
    Db.user_balances.updateOne(
      { _id: Long.fromNumber(ctx.from!.id) },
      {
        $set: { updated: new Date() },
        $inc: { balanceUsdCents: -duration.costUsdCents },
      },
      { upsert: true },
    ),
  );

  const newRentedThru = new Date(
    server.rentedThru.getTime() +
      duration.months.value * 30 * 24 * 60 * 60 * 1000,
  );

  await external(conversation, () =>
    Db.servers.updateOne(
      { _id: server._id },
      {
        $set: {
          rentedThru: newRentedThru,
        },
      },
      { upsert: true },
    ),
  );

  {
    const { text, entities } = fmt`${bold}✅ Сервер был продлен${bold}

🛜 ${server.ipAddress ?? "-"}
⏱️ Аренда до ${newRentedThru.toLocaleDateString()}`;
    await ctx.reply(text, {
      entities,
    });
  }
}

const composer = new Composer<BotContext>();

composer.use(createConversation(buyServer));
composer.use(createConversation(deleteServer));
composer.use(createConversation(extendRent));

export default composer;
