import fs from "node:fs";
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
export const contractFiles=["compose.production.yaml","compose.ec2.yaml","deploy/default.conf.template","scripts/deploy.js","scripts/backup.js","scripts/backup-offsite.js","scripts/graph.js","scripts/contract.js","scripts/release-ec2.js","scripts/provision.js","scripts/migrations.js","scripts/presentation.js","deploy/aws/ec2-preflight.mjs",...fs.readdirSync("database/migrations").filter(f=>f.endsWith(".sql")).sort().map(f=>"database/migrations/"+f)];
export function contract(){
 const hash=createHash("sha256");
 for(const f of contractFiles)hash.update(f+"\0").update(fs.readFileSync(f,"utf8").replaceAll("\r\n","\n")+"\0");
 return hash.digest("hex");
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) console.log(contract());
