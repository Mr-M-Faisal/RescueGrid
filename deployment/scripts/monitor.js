import fs from "node:fs";
import {execFileSync} from "node:child_process";
import {parseEnv} from "node:util";
import {X509Certificate} from "node:crypto";
import {freemem,totalmem} from "node:os";
const dir=".local/production/";
const stat=fs.statfsSync(".");
const age=fs.existsSync(dir+"last-backup")?(Date.now()-fs.statSync(dir+"last-backup").mtimeMs)/3600000:null;
const expiry=(Date.parse(new X509Certificate(fs.readFileSync(".local/tls/server.crt")).validTo)-Date.now())/86400000;
const start=Date.now();
let healthy=1;
try{execFileSync(process.execPath,["deployment/scripts/deploy.js","health","--local-probe"],{timeout:25000,stdio:"ignore"})}catch{healthy=0}
const metrics={Healthy:healthy,ProbeMilliseconds:Date.now()-start,DiskUsedPercent:100*(1-stat.bavail/stat.blocks),MemoryUsedPercent:100*(1-freemem()/totalmem()),CertificateDays:expiry,BackupFresh:Number(age!==null&&age<=26)};
console.log(JSON.stringify(metrics));
if(process.argv.includes("--publish")){
 const {AWS_REGION}=parseEnv(fs.readFileSync(dir+"aws.env","utf8"));
 execFileSync("aws",["cloudwatch","put-metric-data","--namespace","RescueGrid","--region",AWS_REGION,"--metric-data",JSON.stringify(Object.entries(metrics).map(([MetricName,Value])=>({MetricName,Value})))],{stdio:"inherit"});
}
if(!healthy||expiry<=7||metrics.DiskUsedPercent>85||!metrics.BackupFresh)process.exitCode=1;
