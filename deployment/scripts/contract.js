import fs from "node:fs";
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
export const contractFiles=["deployment/docker/docker-compose.prod.yml","deployment/docker/docker-compose.ec2.yml","deployment/nginx/default.conf.template","deployment/scripts/deploy.js","deployment/scripts/backup.js","deployment/scripts/backup-offsite.js","deployment/scripts/graph.js","deployment/scripts/contract.js","deployment/scripts/release-ec2.js","deployment/scripts/provision.js","deployment/scripts/migrations.js","deployment/scripts/presentation.js","deployment/aws/ec2-preflight.mjs",...fs.readdirSync("database/migrations").filter(f=>f.endsWith(".sql")).sort().map(f=>"database/migrations/"+f)];
export function contract(){
 const hash=createHash("sha256");
 for(const f of contractFiles)hash.update(f+"\0").update(fs.readFileSync(f,"utf8").replaceAll("\r\n","\n")+"\0");
 return hash.digest("hex");
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) console.log(contract());
