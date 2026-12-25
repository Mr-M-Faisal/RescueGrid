import "dotenv/config";
import pg from "pg";
import { promisify } from "node:util";
import { scrypt, randomBytes, createHash } from "node:crypto";
import { readFileSync } from "node:fs";
const env = process.env;
export const hosted = env.RG_DEPLOYMENT === "production";
export function secret(name) {
  const value = readFileSync("/run/secrets/" + name, "utf8").trim();
  if (!/^[a-f0-9]{64}$/.test(value)) throw Error("Invalid mounted secret");
  return value;
}
const owner = hosted && process.argv[1]?.endsWith("/deployment/scripts/provision.js");
export const pool = new pg.Pool({
  host: hosted ? "db" : "127.0.0.1",
  user: hosted ? (owner ? "rg_owner" : "rg_api") : env.POSTGRES_USER,
  password: hosted
    ? secret(owner ? "owner" : "runtime")
    : env.POSTGRES_PASSWORD,
  database: env.POSTGRES_DB,
  connectionTimeoutMillis: 5000,
});
export async function transaction(fn) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}
export const random = () => randomBytes(24).toString("hex");
export const sessionKey = (token) =>
  "rg:" +
  env.POSTGRES_DB +
  ":" +
  createHash("sha256").update(token).digest("hex");
export async function hash(password, salt = random()) {
  return (
    salt + ":" + (await promisify(scrypt)(password, salt, 64)).toString("hex")
  );
}
