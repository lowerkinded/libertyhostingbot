import { ObjectId } from "mongodb";
import Env from "./env.ts";

async function request(method: string, path: string, body?: unknown) {
  const res = await fetch(new URL(path, Env.VM_BACKEND_BASE_URL), {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const json = await res.json();

  if (!res.ok) {
    throw new Error(
      `VM backend error status ${res.status} ${res.statusText}\n\n${JSON.stringify(json, null, 2)}`,
    );
  }

  return { res, json };
}

export async function deployServer(serverId: ObjectId) {
  await request("POST", `servers`, {
    serverId: serverId.toString(),
  });
}

export async function postServerPower(
  serverId: ObjectId,
  power: "on" | "off" | "reboot",
) {
  await request("POST", `servers/${serverId}/power`, {
    power,
  });
}

export async function getServerPower(serverId: ObjectId) {
  const { json } = await request("GET", `servers/${serverId}/power`);

  return json.power as "on" | "off" | "reboot";
}

export async function deleteServer(serverId: ObjectId) {
  await request("DELETE", `servers/${serverId}`);
}
