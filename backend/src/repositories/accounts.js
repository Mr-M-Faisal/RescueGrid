import { pool } from "../config/db.js";
export async function activeAccount(user) {
  const {
    rows: [current],
  } = await pool.query(
    "SELECT id,role,generation,organization,organization_name,area,hospital FROM account_access WHERE id=$1 AND enabled AND generation=$2 AND role=$3 AND organization IS NOT DISTINCT FROM $4",
    [user.id, user.generation, user.role, user.organization],
  );
  return current;
}
