import Env from "./env.ts";
import { Api } from "grammy";

export const api = new Api(Env.TELEGRAM_BOT_TOKEN);
