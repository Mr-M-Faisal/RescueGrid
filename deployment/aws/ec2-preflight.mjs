import fs from "node:fs";
import {parseEnv} from "node:util";
import {execFileSync} from "node:child_process";
import {pathToFileURL} from "node:url";
import {verifyGraph} from "../scripts/graph.js";
export function settings(env){
 if(!/^[a-z]{2}-[a-z]+-\d$/.test(env.AWS_REGION||"")||!/^\d{12}$/.test(env.RG_ACCOUNT||"")||!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(env.RG_BUCKET||"")) throw Error("Invalid AWS deployment metadata");
 return env;
}
export function preflight(local=false){
 const dir=".local/production/";
 verifyGraph(fs.readFileSync(dir+"graph.sha256","utf8").trim());
 const {RG_HOST,RG_PORT,RG_BIND}=parseEnv(fs.readFileSync(dir+"settings.env","utf8"));
 if(local){
  if(RG_HOST!=="127.0.0.1"||RG_BIND!=="127.0.0.1"||RG_PORT!=="9419"||process.env.COMPOSE_PROJECT_NAME!=="rg-m19-rehearsal")throw Error("Unsafe rehearsal target");
 }else{
  if(process.platform!=="linux"||process.arch!=="x64"||process.getuid()!==1000||RG_PORT!=="443"||RG_BIND!=="0.0.0.0"||!/^([a-z0-9-]+\.)+[a-z]{2,63}$/.test(RG_HOST))throw Error("Expected ubuntu amd64 user and HTTPS domain");
  if((fs.statSync(dir).mode&0o077)!==0)throw Error("Private settings directory required");
  for(const file of ["owner","runtime","cache","bootstrap","presentation"]){
   const stat=fs.lstatSync(dir+file);
   if(!stat.isFile()||stat.uid!==1000||(stat.mode&0o077)!==0)throw Error("Check secret permissions");
  }
  const stat=fs.statfsSync(".");
  if(stat.bavail*stat.bsize < 6*1024**3)throw Error("Insufficient staging disk space");
  settings(parseEnv(fs.readFileSync(dir+"aws.env","utf8")));
 }
 const run=(...args)=>execFileSync("docker",args,{encoding:"utf8"}).trim();
 if(!/^linux\/(amd64|x86_64)$/.test(run("info","--format","{{.OSType}}/{{.Architecture}}")))throw Error("Expected Docker Linux amd64");
 run("compose","--env-file",dir+"settings.env","-f","deployment/docker/docker-compose.prod.yml","-f","deployment/docker/docker-compose.ec2.yml","config","--quiet");
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
 process.env.RG_TAG="preflight";
 preflight(process.argv.includes("--rehearse"));
 console.log("Graph, host and Compose preflight passed");
}
