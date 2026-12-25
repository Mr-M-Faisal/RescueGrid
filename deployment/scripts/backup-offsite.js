import fs from "node:fs";
import {execFileSync} from "node:child_process";
import {randomUUID} from "node:crypto";
import {parseEnv} from "node:util";
import {createHash} from "node:crypto";

const [action,key]=process.argv.slice(2);
const local = action==="rehearse";
if(!local && !["upload","restore"].includes(action))throw Error("Expected rehearse, upload or restore");
const config=local?{}:parseEnv(fs.readFileSync(".local/production/aws.env","utf8"));
const {RG_BUCKET:bucket,AWS_REGION:region}=config;
if(!local && (!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket||"") || !/^[a-z]{2}-[a-z]+-\d$/.test(region||"")))throw Error("Invalid backup region or bucket");
const aws=(...args)=>execFileSync("aws",["s3api",...args,"--bucket",bucket,"--region",region,"--no-cli-pager"],{encoding:"utf8",stdio:["ignore","pipe","inherit"]}).trim();
const save=(file,data)=>fs.writeFileSync(file,data,{flag:"wx",mode:0o600});
const dir=".local/backups/";
fs.mkdirSync(dir,{recursive:true,mode:0o700});
const copy=randomUUID().replaceAll("-","");
const path=dir+"copy-"+copy;
const object=(name)=>"backups/"+name;
async function put(source,name) {
  if(local)return fs.copyFileSync(source,dir+"offline-"+name,fs.constants.COPYFILE_EXCL);
  const hash=createHash("sha256");
  for await (const chunk of fs.createReadStream(source)) hash.update(chunk);
  aws("put-object","--key",object(name),"--body",source,"--server-side-encryption","AES256","--checksum-sha256",hash.digest("base64"),"--if-none-match","*");
}
function get(name,dest){
  if(local)return fs.copyFileSync(dir+"offline-"+name,dest,fs.constants.COPYFILE_EXCL);
  if(fs.existsSync(dest))throw Error("Destination occupied");
  aws("get-object","--key",object(name),"--checksum-mode","ENABLED",dest);
}
let name=key;
if(action!=="restore"){
  // Restore verification creates another database. Refuse to consume the
  // last staging reserve. Never remove existing recovery evidence here.
  const space = fs.statfsSync(dir);
  if (!local && space.bavail * space.bsize < 6 * 1024 ** 3)
    throw Error("Insufficient backup staging space");
  if(!local && aws("get-bucket-versioning","--query","Status","--output","text")!=="Enabled")throw Error("Enable bucket versioning");
  const result=execFileSync(process.execPath,["deployment/scripts/backup.js","--production"],{encoding:"utf8"});
  const match=/hosted-([a-f0-9]{32})\.dump .* (\d+(?:\|\d+){4})\s*$/.exec(result);
  if(!match)throw Error("No verified backup");
  name=match[1];
  const file=dir+"hosted-"+name+".dump";
  const checksum=fs.readFileSync(file+".sha256","utf8").trim();
  save(file+".json",JSON.stringify({checksum,counts:match[2],created:new Date()}));
  await put(file,name+".dump");
  await put(file+".json",name+".json");
  if(!local){
    const remote = JSON.parse(aws("head-object", "--key", object(name+".dump"),
      "--checksum-mode", "ENABLED", "--output", "json"));
    if (remote.ContentLength !== fs.statSync(file).size ||
        remote.ChecksumSHA256 !== Buffer.from(checksum, "hex").toString("base64") ||
        remote.ServerSideEncryption !== "AES256" || !remote.VersionId)
      throw Error("Offsite backup verification failed");
    fs.writeFileSync(".local/production/last-backup",name+"\n",{mode:0o600});
    console.log("Encrypted versioned backup verified",name);
  }
}
if(local||action==="restore"){
  if(!/^[a-f0-9]{32}$/.test(name||"")) throw Error("Expected immutable backup identifier");
  get(name+".json",path+".json");
  const {checksum,counts}=JSON.parse(fs.readFileSync(path+".json","utf8"));
  if(!/^[a-f0-9]{64}$/.test(checksum)||!/^\d+(?:\|\d+){4}$/.test(counts))throw Error("Invalid restore metadata");
  get(name+".dump",path+".dump");
  execFileSync(process.execPath,["deployment/scripts/backup.js","--production","--verify-copy",copy,checksum,counts],{stdio:"inherit"});
}
