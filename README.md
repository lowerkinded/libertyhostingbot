# libertyhostingbot

This is a Telegram bot for a hosting provider that I used to run. I have excluded the vmmanager module from the repository, though I've left its API client file in.

## Deploying

Use the compose.yaml file. The file assumes that you have a Traefik setup for the bot's payment webhook. You will need to provide an .env file as src/env.ts expects.
