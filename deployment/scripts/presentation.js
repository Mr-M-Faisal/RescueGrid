import fs from "node:fs";
import {randomBytes} from "node:crypto";
const file=".local/production/presentation";
if(!fs.existsSync(".local/production/bootstrap"))throw Error("Initialize protected deployment settings first");
const roles=["citizen","dispatcher","hospital","driver","paramedic"];
fs.writeFileSync(file,JSON.stringify(Object.fromEntries(roles.map(role=>[role,randomBytes(32).toString("hex")]))),{flag:"wx",mode:0o600});
console.log("Private fictional presentation credentials created. Only fresh databases are initialized.");
