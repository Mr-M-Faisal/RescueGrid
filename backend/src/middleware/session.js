import { sessionKey } from "../config/db.js";
import { activeAccount } from "../repositories/accounts.js";
// HTTP and sockets recheck access after a role change or suspension.
export function sessionVerifier(redis, fail) {
  return async function authenticate(token) {
    if (typeof token !== "string" || token.length !== 48)
      fail(401, "Sign in again");
    const user = JSON.parse(await redis.get(sessionKey(token)));
    if (!user) fail(401, "Sign in again");
    const current = await activeAccount(user);
    if (!current) fail(401, "Sign in again");
    return current;
  };
}
