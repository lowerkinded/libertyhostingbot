const ADMIN_USER_ID = Deno.env.get("ADMIN_USER_ID");

if (!ADMIN_USER_ID) {
  throw new Error("No ADMIN_USER_ID");
}

const CRYPTO_PAY_TOKEN = Deno.env.get("CRYPTO_PAY_TOKEN");

if (!CRYPTO_PAY_TOKEN) {
  throw new Error("No CRYPTO_PAY_TOKEN");
}

const ERRORS_CHAT_ID = Deno.env.get("ERRORS_CHAT_ID");

if (!ERRORS_CHAT_ID) {
  throw new Error("No ERRORS_CHAT_ID");
}

const LZT_MARKET_API_KEY = Deno.env.get("LZT_MARKET_API_KEY");

if (!LZT_MARKET_API_KEY) {
  throw new Error("No LZT_MARKET_API_KEY");
}

const LZT_MARKET_MERCHANT_ID = Deno.env.get("LZT_MARKET_MERCHANT_ID");

if (!LZT_MARKET_MERCHANT_ID) {
  throw new Error("No LZT_MARKET_MERCHANT_ID");
}

const LZT_MARKET_MERCHANT_KEY = Deno.env.get("LZT_MARKET_MERCHANT_KEY");

if (!LZT_MARKET_MERCHANT_KEY) {
  throw new Error("No LZT_MARKET_MERCHANT_KEY");
}

const MONGODB_URL = Deno.env.get("MONGODB_URL");

if (!MONGODB_URL) {
  throw new Error("No MONGODB_URL");
}

const PLATEGA_MERCHANT_ID = Deno.env.get("PLATEGA_MERCHANT_ID");

if (!PLATEGA_MERCHANT_ID) {
  throw new Error("No PLATEGA_MERCHANT_ID");
}

const PLATEGA_SECRET = Deno.env.get("PLATEGA_SECRET");

if (!PLATEGA_SECRET) {
  throw new Error("No PLATEGA_SECRET");
}

const SERVER_LOG_CHAT_ID = Deno.env.get("SERVER_LOG_CHAT_ID");

if (!SERVER_LOG_CHAT_ID) {
  throw new Error("No SERVER_LOG_CHAT_ID");
}

const TELEGRAM_BOT_TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN");

if (!TELEGRAM_BOT_TOKEN) {
  throw new Error("No TELEGRAM_BOT_TOKEN");
}

const TELEGRAM_BOT_USERNAME = Deno.env.get("TELEGRAM_BOT_USERNAME");

if (!TELEGRAM_BOT_USERNAME) {
  throw new Error("No TELEGRAM_BOT_USERNAME");
}

const USER_LOG_CHAT_ID = Deno.env.get("USER_LOG_CHAT_ID");

if (!USER_LOG_CHAT_ID) {
  throw new Error("No USER_LOG_CHAT_ID");
}

const VM_BACKEND_BASE_URL = Deno.env.get("VM_BACKEND_BASE_URL");

if (!VM_BACKEND_BASE_URL) {
  throw new Error("No VM_BACKEND_BASE_URL");
}

const WEBHOOK_BASE_URL = Deno.env.get("WEBHOOK_BASE_URL");

if (!WEBHOOK_BASE_URL) {
  throw new Error("No WEBHOOK_BASE_URL");
}

export default {
  ADMIN_USER_ID,
  ERRORS_CHAT_ID,
  CRYPTO_PAY_TOKEN,
  LZT_MARKET_API_KEY,
  LZT_MARKET_MERCHANT_ID,
  LZT_MARKET_MERCHANT_KEY,
  PLATEGA_MERCHANT_ID,
  PLATEGA_SECRET,
  MONGODB_URL,
  SERVER_LOG_CHAT_ID,
  TELEGRAM_BOT_TOKEN,
  TELEGRAM_BOT_USERNAME,
  USER_LOG_CHAT_ID,
  VM_BACKEND_BASE_URL,
  WEBHOOK_BASE_URL,
};
