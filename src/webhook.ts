// import CryptoBotAPI from "crypto-bot-api";
import Env from "./env.ts";
import * as Db from "./db.ts";
import { Long } from "mongodb";
import { payOutReferral } from "./referrals.ts";

Deno.serve(async (req) => {
  const url = new URL(req.url);

  switch (url.pathname) {
    case "/crypto-pay": {
      const signature = req.headers.get("crypto-pay-api-signature");
      const json = await req.json();

      console.log("crypto pay");

      // if (
      //   !signature ||
      //   !CryptoBotAPI.checkSignature(Env.CRYPTO_PAY_TOKEN, signature, json)
      // ) {
      //   console.log("crypto-pay-api-signature wrong");

      //   return new Response(null, { status: 401 });
      // }

      console.log(json);

      if (json.update_type === "invoice_paid") {
        const invoice = json.payload;
        const invoiceId = invoice.invoice_id;

        const ourInvoice = await Db.invoices.findOne({
          cryptoPay: { invoiceId: Long.fromNumber(invoiceId) },
        });

        if (!ourInvoice) {
          console.log(`Unknown invoice id ${invoiceId}`);
          return new Response();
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
      }

      break;
    }
    case "/lzt-market": {
      const secretKey = req.headers.get("x-secret-key");
      const json = await req.json();

      console.log("lzt market");

      if (secretKey !== Env.LZT_MARKET_MERCHANT_KEY) {
        console.log("x-secret-key wrong");

        return new Response(null, { status: 401 });
      }

      console.log(json);

      if (json.status === "paid") {
        const invoiceId = json.invoice_id;

        const ourInvoice = await Db.invoices.findOne({
          lztMarket: { invoiceId: Long.fromNumber(invoiceId) },
        });

        if (!ourInvoice) {
          console.log(`Unknown invoice id ${invoiceId}`);
          return new Response();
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
      }

      break;
    }
    case "platega": {
      const merchantId = req.headers.get("x-merchantid");
      const secret = req.headers.get("x-secret");
      const json = await req.json();

      console.log("platega");

      if (
        merchantId !== Env.PLATEGA_MERCHANT_ID ||
        secret !== Env.PLATEGA_SECRET
      ) {
        console.log("wrong headers", merchantId, secret);

        return new Response(null, { status: 401 });
      }

      if (json.status === "CONFIRMED") {
        const transactionId = json.id;

        const ourInvoice = await Db.invoices.findOne({
          platega: { transactionId },
        });

        if (!ourInvoice) {
          console.log(`Unknown transaction id ${transactionId}`);
          return new Response();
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
      }

      console.log(json);
    }
  }

  return new Response();
});
