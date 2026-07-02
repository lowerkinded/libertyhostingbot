import { User } from "grammy/types";
import Env from "./env.ts";
import { Int32, Long, MongoClient, ObjectId, ServerApiVersion } from "mongodb";
import { ISession } from "@grammyjs/storage-mongodb";

export const client = new MongoClient(Env.MONGODB_URL, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
  promoteLongs: false,
  promoteValues: false,
});
export const db = client.db();

export type Invoices = {
  _id: ObjectId;
  created: Date;
  amountUsdCents: Int32;
  payerId: Long;
  paid: Date | null;
  aborted: Date | null;
  cryptoPay: { invoiceId: Long } | null;
  lztMarket: { invoiceId: Long } | null;
  telegram: { chatId: Long; messageId: Long } | null;
  platega: { paymentMethod: number; transactionId: string } | null;
};

export type PromoCodes = {
  _id: ObjectId;
  created: Date;
  valueUsdCents: Int32;
  redeemed: Date | null;
  redeemerId: Long | null;
};

export type Referrals = {
  _id: ObjectId;
  created: Date;
  updated: Date;
  refererId: Long;
  refereeId: Long;
  refererEarnedUsdCents: Int32;
};

export type ServerOperatingSystems = { _id: ObjectId; displayName: string };

export type ServerPlans = {
  _id: ObjectId;
  listPublicly: boolean;
  availableInRegions: ObjectId[];
  vcpus: Int32;
  ramGb: Int32;
  diskGb: Int32;
  rentUsdCents: Int32;
  specifications: string;
};

export type ServerRegions = {
  _id: ObjectId;
  listPublicly: boolean;
  regionName: string;
  regionIcon: string;
  continentName: string;
  continentIcon: string;
};

export type ServerRentDurations = {
  _id: ObjectId;
  months: Int32;
  monthsText: string;
  discountPercent: Int32;
};

export type Servers = {
  _id: ObjectId;
  created: Date;
  ownerId: Long;
  planId: ObjectId;
  regionId: ObjectId;
  rentedFrom: Date;
  rentedThru: Date;
  ipAddress: string | null;
  deployed: Date | null;
  deleted: Date | null;
};

export type UserBalances = {
  _id: Long;
  updated: Date;
  balanceUsdCents: Int32;
};

export type Users = {
  _id: Long;
  created: Date;
  updated: Date;
  telegramUser: User;
};

export type ViewAs = {
  _id: Long;
  viewAsUserId: Long;
};

export const invoices = db.collection<Invoices>("invoices");
export const grammy_conversations = db.collection<ISession>(
  "grammy_conversations",
);
export const grammy_sessions = db.collection<ISession>("grammy_sessions");
export const promo_codes = db.collection<PromoCodes>("promo_codes");
export const referrals = db.collection<Referrals>("referrals");
export const server_operating_systems = db.collection<ServerOperatingSystems>(
  "server_operating_systems",
);
export const server_plans = db.collection<ServerPlans>("server_plans");
export const server_regions = db.collection<ServerRegions>("server_regions");
export const server_rent_durations = db.collection<ServerRentDurations>(
  "server_rent_durations",
);
export const servers = db.collection<Servers>("servers");
export const users = db.collection<Users>("users");
export const user_balances = db.collection<UserBalances>("user_balances");
export const view_as = db.collection<ViewAs>("view_as");

await client.connect();
