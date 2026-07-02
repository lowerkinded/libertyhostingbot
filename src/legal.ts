import { Composer, Context } from "grammy";
import { bold, fmt } from "@grammyjs/parse-mode";

const composer = new Composer<Context>();

async function replyWithTerms(ctx: Context) {
  {
    const { text, entities } =
      fmt`${bold}Пользовательское соглашение Либерти Хостинг${bold}

Вы можете найти пользовательское соглашение по ссылке: https://telegra.ph/Polzovatelskoe-soglashenie-04-01-19

Помимо пользовательского соглашения указанного выше, действуют следующие условия:

1. После остановки сервера по той или иной причине, пользователь имеет право получить конкретные папки/файлы из сервера в виде архива.
2. Деньги, потраченные пользователем на покупку/продление сервера на какой-либо период, не подлежат возврату, при том условии, что тот сервер сохраняет работоспособность на весь период аренды.
3. Пользователь, совершающий попытки получить бесплатные услуги путем взлома, мошенничества или недоработок в боте, будет лишен доступа к боту Либерти и доступа к серверам того пользователя.
4. Спустя 24 часов после момента истечения аренды, Либерти отключает сервер без возможности включения до момента продления аренды.
5. Спустя 5 суток после момента истечения аренды, Либерти удаляет сервер, а также все данные на сервере.
6. Либерти имеет право преждевременно остановить аренду сервера, на котором пользователь выполнял следующее (одно из или более):
  — Флуд трафиком, направленный на конкретные айпи-адреса или домены;
  — Спуфинг исходящего айпи-адреса;
  — Сканирование широких подсетей.`;

    await ctx.reply(text, {
      entities,
      reply_markup: { remove_keyboard: true },
    });
  }
}

async function replyWithPrivacy(ctx: Context) {
  {
    const { text, entities } =
      fmt`${bold}Политика конфиденциальности Либерти Хостинг${bold}

Вы можете найти политику конфиденциальности по ссылке: https://telegra.ph/Politika-konfidencialnosti-04-01-26`;

    await ctx.reply(text, {
      entities,
      reply_markup: { remove_keyboard: true },
    });
  }
}

composer.command("terms", replyWithTerms);
composer.command("privacy", replyWithPrivacy);

composer.command("support", async (ctx) => {
  {
    const { text, entities } =
      fmt`${bold}💬 Контакт техподдержки Либерти Хостинг${bold}

@libertyhostingsupport`;

    await ctx.reply(text, {
      entities,
      reply_markup: { remove_keyboard: true },
    });
  }
});

composer.command("start", async (ctx, next) => {
  if (ctx.match !== "terms") {
    await next();
    return;
  }

  await replyWithTerms(ctx);
});

composer.command("start", async (ctx, next) => {
  if (ctx.match !== "privacy") {
    await next();
    return;
  }

  await replyWithPrivacy(ctx);
});

export default composer;
