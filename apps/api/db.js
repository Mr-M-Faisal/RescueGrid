import "dotenv/config";
import pg from "pg";
import { promisify } from "node:util";
import { scrypt, randomBytes, createHash } from "node:crypto";
const env = process.env;
export const pool = new pg.Pool({
  host: "127.0.0.1",
  user: env.POSTGRES_USER,
  password: env.POSTGRES_PASSWORD,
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
