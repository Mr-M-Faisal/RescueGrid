import { z } from "zod";
import { timingSafeEqual } from "node:crypto";
import { pool, transaction, hash } from "../config/db.js";
import { audit } from "./coordination.js";
import { serviceAreas } from "../../../shared/contracts/index.js";

const password = z
  .string()
  .min(12)
  .max(128)
  .refine((v) => v.trim().length >= 12);
const alias = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z][a-z0-9-]{2,30}$/);
const id = z.number().int().positive().max(2147483647);
const revision = z.number().int().nonnegative();
export async function matches(secret, stored) {
  const actual = await hash(secret, stored.split(":")[0]);
  return timingSafeEqual(Buffer.from(stored), Buffer.from(actual));
}
async function limit(redis, ip, fail) {
  const key = "accounts:" + process.env.POSTGRES_DB + ":" + ip;
  const n = await redis.incr(key);
  if (n === 1) await redis.expire(key, 60);
  if (n > 15) fail(429, "Try again in one minute");
}
async function create(db, address, role, organization, encoded, actor) {
  const {
    rows: [row],
  } = await db.query(
    "INSERT INTO users(email,role,organization,password_hash) VALUES($1,$2,$3,$4) RETURNING id",
    [address, role, organization, encoded],
  );
  await audit(db, actor ?? row, "Account created", {
    account: row.id,
    role,
    organization,
  });
  return { id: row.id, email: address, role };
}
export function signup(app, { redis, io, fail }) {
  app.post("/register", async (req, res) => {
    await limit(redis, req.ip, fail);
    const input = z.strictObject({ alias, password }).parse(req.body);
    const encoded = await hash(input.password);
    const result = await transaction(async (db) => {
      if (
        !(await db.query("SELECT signup FROM account_settings FOR SHARE"))
          .rows[0].signup
      )
        fail(403, "Citizen registration is paused");
      return create(
        db,
        input.alias + "@citizen.test",
        "citizen",
        null,
        encoded,
      );
    });
    io.to("audit").emit("refresh");
    res.json(result);
  });
}
export async function directoryData() {
  const { rows: accounts } = await pool.query(
    "SELECT id,email,role,enabled,generation,organization,organization_name,area FROM account_access ORDER BY id DESC",
  );
  const { rows: organizations } = await pool.query(
    "SELECT * FROM organizations ORDER BY id",
  );
  const {
    rows: [settings],
  } = await pool.query("SELECT signup,hours,revision FROM account_settings");
  return { accounts, organizations, settings };
}
export function manage(app, { redis, io, fail }) {
  const revoke = (id) => io.in("user:" + id).disconnectSockets(true);
  app.post("/account/password", async (req, res) => {
    await limit(redis, req.ip, fail);
    const { current, next } = z
      .strictObject({ current: z.string().min(1).max(200), next: password })
      .parse(req.body);
    const { user } = req;
    const {
      rows: [row],
    } = await pool.query("SELECT password_hash FROM users WHERE id=$1", [
      user.id,
    ]);
    if (current === next || !(await matches(current, row.password_hash)))
      fail(400, "Check current and new passwords");
    const encoded = await hash(next);
    await transaction(async (db) => {
      const result = await db.query(
        "UPDATE users SET password_hash=$1,generation=generation+1 WHERE id=$2 AND enabled AND generation=$3",
        [encoded, user.id, user.generation],
      );
      if (!result.rowCount) fail(401, "Sign in again");
      await audit(db, user, "Password changed", { account: user.id });
    });
    revoke(user.id);
    io.to("audit").emit("refresh");
    res.sendStatus(204);
  });
  app.post("/management/:action", async ({ user, body, params }, res) => {
    if (user.role !== "admin") fail(403, "Administrator required");
    const action = z
      .enum(["organization", "staff", "access", "settings"])
      .parse(params.action);
    const result = await transaction(async (db) => {
      if (action === "organization") {
        const data = z
          .strictObject({
            name: z.string().trim().min(3).max(60),
            area: z.enum(serviceAreas),
          })
          .parse(body);
        const {
          rows: [org],
        } = await db.query(
          "INSERT INTO organizations(name,area) VALUES($1,$2) RETURNING id",
          [data.name, data.area],
        );
        await audit(db, user, "Fleet organization created", {
          organization: org.id,
          area: data.area,
        });
        return org;
      }
      if (action === "staff") {
        const data = z
          .strictObject({
            alias,
            password,
            role: z.enum(["hospital", "dispatcher"]),
            organization: id,
          })
          .parse(body);
        const {
          rows: [org],
        } = await db.query("SELECT * FROM organizations WHERE id=$1", [
          data.organization,
        ]);
        if (!org || (data.role === "hospital" ? !org.hospital : org.id !== 1))
          fail(400, "Choose a matching organization");
        return create(
          db,
          data.alias + "@staff.test",
          data.role,
          org.id,
          await hash(data.password),
          user,
        );
      }
      if (action === "settings") {
        const data = z
          .strictObject({
            signup: z.boolean(),
            hours: z.number().int().min(1).max(24),
            revision,
          })
          .parse(body);
        const saved = await db.query(
          "UPDATE account_settings SET signup=$1,hours=$2,revision=revision+1 WHERE revision=$3",
          [data.signup, data.hours, data.revision],
        );
        if (!saved.rowCount) fail(409, "Settings changed. Refresh and review.");
        await audit(db, user, "Account settings changed", data);
        return { revision: data.revision + 1 };
      }
      const data = z
        .strictObject({ id, enabled: z.boolean(), generation: revision })
        .parse(body);
      const {
        rows: [target],
      } = await db.query("SELECT * FROM users WHERE id=$1 FOR UPDATE", [
        data.id,
      ]);
      if (!target || target.role === "admin")
        fail(403, "Administrator accounts are protected");
      if (target.generation !== data.generation)
        fail(409, "Account changed. Refresh and review.");
      if (target.enabled === data.enabled) return {};
      if (!data.enabled) {
        const {
          rows: [unit],
        } = await db.query(
          "SELECT on_duty FROM vehicles WHERE driver=$1 OR paramedic=$1 FOR UPDATE",
          [data.id],
        );
        if (unit?.on_duty) fail(409, "End the shift before suspension");
        if (target.role === "hospital") {
          await db.query(
            "SELECT id FROM organizations WHERE id=$1 FOR UPDATE",
            [target.organization],
          );
          if (
            !(
              await db.query(
                "SELECT FROM users WHERE organization=$1 AND role='hospital' AND enabled AND id<>$2",
                [target.organization, data.id],
              )
            ).rowCount
          )
            fail(409, "Keep one active hospital account");
        }
      }
      await db.query(
        "UPDATE users SET enabled=$1,generation=generation+1 WHERE id=$2",
        [data.enabled, data.id],
      );
      await audit(
        db,
        user,
        data.enabled ? "Account restored" : "Account suspended",
        { account: data.id },
      );
      return { id: data.id };
    });
    if (action === "access" && result.id) revoke(result.id);
    io.to("audit").emit("refresh");
    res.json(result);
  });
}
