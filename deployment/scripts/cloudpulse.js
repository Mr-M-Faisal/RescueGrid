import fs from "node:fs";
import {parseEnv} from "node:util";
import {pathToFileURL} from "node:url";
export function monitors(host) {
 if(!/^([a-z0-9-]+\.)+[a-z]{2,63}$/.test(host)) throw Error("Expected public deployment hostname");
 return [["Web","/"],["Readiness","/api/health/ready"]].map(([name,path])=>({
  name:"RescueGrid "+name,url:"https://"+host+path,intervalSeconds:60,failureThreshold:2,expectedStatus:200,authorized:true,emailEnabled:false,enabled:true
 }));
}
export async function register(host,server,cookie,request=fetch){
 const url=new URL(server);
 if(url.protocol!=="https:"||url.origin!==server||!cookie||/[\r\n]/.test(cookie)) throw Error("Provide the trusted HTTPS CloudPulse origin and private session");
 const call=async(body)=>{
  const response=await request(server+"/api/v1/monitors",{method:body?"POST":"GET",redirect:"error",signal:AbortSignal.timeout(8000),headers:{Cookie:cookie,Origin:server,"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined});
  if(response.status!==(body?201:200))throw Error("CloudPulse registration failed: HTTP "+response.status);
  return response.json();
 };
 const desired=monitors(host);
 const current=(await call()).monitors;
 for(const spec of desired){
  const old=current.find(m=>m.url===spec.url);
  if(old){
   if(!old.enabled || old.expectedStatus!==200)throw Error("Review existing CloudPulse monitor settings");
   continue;
  }
  const result=await call(spec);
  if(result.monitor?.url!==spec.url)throw Error("Monitor confirmation missing");
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const dir=".local/production/";
 const {RG_HOST}=parseEnv(fs.readFileSync(dir+"settings.env","utf8"));
 if(process.argv[2]==="--register"){
  const path=dir+"cloudpulse-session";
  if((fs.statSync(path).mode&0o077)!==0)throw Error("Private CloudPulse file required");
  const {origin,cookie}=JSON.parse(fs.readFileSync(path,"utf8"));
  await register(RG_HOST,origin,cookie);
  console.log("CloudPulse monitor definitions confirmed");
 }else console.log(JSON.stringify(monitors(RG_HOST),null,2));
}
