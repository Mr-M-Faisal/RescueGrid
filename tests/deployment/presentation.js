// Only for the dedicated local EC2 rehearsal. Never take a remote URL.
import assert from "node:assert/strict";
import fs from "node:fs";
import {request} from "node:https";
import {randomUUID} from "node:crypto";
import {preflight} from "../../deployment/aws/ec2-preflight.mjs";

if(!process.cwd().replaceAll("\\","/").endsWith("/.local/m19-rehearsal"))
  throw Error("Use the isolated rehearsal copy");
process.env.RG_TAG="preflight";
preflight(true);
const dir=".local/production/";
const ca=fs.readFileSync(".local/tls/server.crt");
const passwords=JSON.parse(fs.readFileSync(dir+"presentation","utf8"));
passwords.admin=fs.readFileSync(dir+"bootstrap","utf8").trim();
const email={
  citizen:"citizen-demo", dispatcher:"dispatcher-demo", driver:"driver-rg-190",
  paramedic:"paramedic-rg-190", hospital:"hospital-1", admin:"admin"
};
const call=(path,token,body)=>new Promise((resolve,reject)=>{
 const origin="https://127.0.0.1:9419";
 const req=request(origin+"/api/"+path,{
   ca,method:body?"POST":"GET",timeout:20000,
   headers:{Origin:origin,"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})}
 },res=>{
   let data="";
   res.on("data",c=>data+=c);
   res.on("end",()=>{try{
     resolve({status:res.statusCode,data:data?JSON.parse(data):null});
   }catch{reject(Error("Invalid API response"))}});
 });
 req.on("timeout",()=>req.destroy(Error("Timeout"))).on("error",reject);
 req.end(JSON.stringify(body));
});
for(const [role,name] of Object.entries(email)){
 const login=await call("login",null,{email:name+"@rescuegrid.test",password:passwords[role]});
 assert.equal(login.status,200,role);
 assert.equal(login.data.role,role);
 const {token}=login.data;
 try{
  const dashboard=await call("dashboard/"+role,token);
  assert.equal(dashboard.status,200);
  if(role==="admin"){
   assert.equal(dashboard.data.settings.signup,false);
   const jobs=await Promise.all([1,2,3,4].map(seed=>call("exercises",token,{seed,count:100,fleet:4,disruption:"none",start:0,length:1})));
   assert(jobs.some(j=>j.status===200));
   assert(jobs.some(j=>j.status===429));
   assert(jobs.every(j=>[200,429].includes(j.status)));
   assert.equal((await call("exercises",token,{seed:12,count:2,fleet:2,disruption:"none",start:0,length:1})).status,200);
  }
  if(role==="citizen")
   assert.equal((await call("exercises",token,{requestId:randomUUID()})).status,403);
 }finally{
  assert.equal((await call("logout",token,{})).status,204);
 }
}
console.log("Six generated logins, closed signup, dashboard access, exercise limit and retry passed");
