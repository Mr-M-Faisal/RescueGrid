import fs from "node:fs";
import {execFileSync} from "node:child_process";
import {parseEnv} from "node:util";
import {pathToFileURL} from "node:url";
import {preflight,settings} from "../aws/ec2-preflight.mjs";
import {contract} from "./contract.js";
const dir=".local/production/";
export function imageReference(env,service,digest){
 const {RG_ACCOUNT:account,AWS_REGION:region}=settings(env);
 if(!["api","web"].includes(service)||!/^sha256:[0-9a-f]{64}$/.test(digest))throw Error("Invalid immutable image");
 return account+".dkr.ecr."+region+".amazonaws.com/rescuegrid-"+service+"@"+digest;
}
export function compatible(previous,current){
 return Boolean(previous && previous.contract===current.contract && previous.graph===current.graph && /^[a-f0-9]{40}$/.test(previous.tag));
}
// An operation that failed after updating services must remain a failed
// deployment, including when the previous release was recovered.
export function switchRelease(action, target, last, stage, deploy) {
  if (!["promote", "rollback"].includes(action)) throw Error("Invalid operation");
  if (action === "rollback" && !compatible(last, target))
    throw Error("The active schema or graph does not permit rollback");
  stage(target);
  try {
    deploy(action, target);
  } catch (error) {
    if (action === "promote" && compatible(last, target)) {
      stage(last);
      deploy("rollback", last);
    }
    throw error;
  }
}

function run(){
 const [action,tag]=process.argv.slice(2);
 if(!["promote","rollback"].includes(action)||!/^[a-f0-9]{40}$/.test(tag))throw Error("Use promote or rollback and a full Git SHA");
 process.env.COMPOSE_PROJECT_NAME="rescuegrid-production";
 process.env.RG_TAG=tag;
 preflight();
 const env=parseEnv(fs.readFileSync(dir+"aws.env","utf8"));
 const region=env.AWS_REGION;
 const aws=(...args)=>execFileSync("aws",[...args,"--region",region,"--no-cli-pager"],{encoding:"utf8"}).trim();
 const docker=(...args)=>execFileSync("docker",args,{encoding:"utf8"}).trim();
 const registry=imageReference(env,"api","sha256:"+"0".repeat(64)).split("/")[0];
 execFileSync("docker",["login","--username","AWS","--password-stdin",registry],{input:aws("ecr","get-login-password"),stdio:["pipe","ignore","inherit"]});
 const ledger=dir+"releases.jsonl";
 const records=fs.existsSync(ledger)?fs.readFileSync(ledger,"utf8").trim().split("\n").map(v=>JSON.parse(v)):[];
 const last=records.at(-1);
 const next={tag,contract:contract(),graph:fs.readFileSync(dir+"graph.sha256","utf8").trim()};
 const known=records.find(r=>r.tag===tag);
 if(action==="rollback"&&!compatible(known,next)) throw Error("Rollback requires previously verified compatible release");
 if(action==="promote"&&known)throw Error("Release already verified");
 const stage=release=>{
  for(const service of ["api","web"]){
   const digest=release[service]??aws("ecr","describe-images","--repository-name","rescuegrid-"+service,"--image-ids","imageTag="+release.tag,"--query","imageDetails[0].imageDigest","--output","text");
   const image=imageReference(env,service,digest);
   docker("pull",image);
   const labels=JSON.parse(docker("image","inspect","--format","{{json .Config.Labels}}",image));
   if(labels["org.opencontainers.image.version"]!==release.tag||labels["org.rescuegrid.contract"]!==release.contract)throw Error("Image or host contract mismatch");
   docker("tag",image,"rescuegrid-"+service+":"+release.tag);
   release[service]=digest;
  }
 };
 const target=known??next;
 const deploy=(mode,r)=>execFileSync(process.execPath,["deployment/scripts/deploy.js",mode,r.tag,"--ec2","--local-probe"],{stdio:"inherit"});
 switchRelease(action, target, last, stage, deploy);
 fs.appendFileSync(ledger,JSON.stringify(target)+"\n",{mode:0o600});
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)run();
