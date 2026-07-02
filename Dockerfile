FROM denoland/deno:latest AS dependencies
WORKDIR /app
COPY deno.json deno.lock ./
RUN deno ci --prod --skip-types

FROM dependencies AS bot
COPY . .
CMD ["deno", "run", "--allow-all", "src/bot.ts"]

FROM dependencies AS maintenance-bot
COPY . .
CMD ["deno", "run", "--allow-all", "src/maintenance-bot.ts"]

FROM dependencies AS webhook
COPY . .
CMD ["deno", "run", "--allow-all", "src/webhook.ts"]
