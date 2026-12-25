import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { randomUUID } from "node:crypto";
import { graphNames, verifyGraph, fingerprint } from "../../deployment/scripts/graph.js";
import { contract } from "../../deployment/scripts/contract.js";
import { compatible, imageReference, switchRelease } from "../../deployment/scripts/release-ec2.js";
import { register,monitors } from "../../deployment/scripts/cloudpulse.js";
import { settings } from "../../deployment/aws/ec2-preflight.mjs";

test("EC2 host has no public app or data port and retains encrypted storage",()=>{
 const {Resources:r,Parameters:p}=JSON.parse(fs.readFileSync("deployment/aws/ec2.json"));
 const cidr=new RegExp("^"+p.Presenter.AllowedPattern+"$");
 assert(cidr.test("192.0.2.1/32"));
 assert(!cidr.test("0.0.0.0/0"));
 const ports=r.Firewall.Properties.SecurityGroupIngress;
 assert.deepEqual(ports.map(p=>p.FromPort).sort(),[443,80]);
 assert.deepEqual(ports.find(p=>p.FromPort===443).CidrIp,{Ref:"Presenter"});
 const host=r.Host.Properties;
 assert.equal(host.MetadataOptions.HttpTokens,"required");
 assert.equal(host.BlockDeviceMappings[0].Ebs.Encrypted,true);
 assert.equal(host.BlockDeviceMappings[0].Ebs.DeleteOnTermination,false);
 assert.equal(r.Vault.Properties.VersioningConfiguration.Status,"Enabled");
 assert.equal(r.ApiImages.Properties.ImageTagMutability,"IMMUTABLE");
 assert.equal(r.WebImages.Properties.ImageTagMutability,"IMMUTABLE");
});

test("GitHub OIDC roles are separated and deployment targets a fixed SSM document", () => {
  const { Resources } = JSON.parse(fs.readFileSync("deployment/aws/release-roles.json"));
  for (const [key, environment] of [["Publisher", "publisher"], ["Deployer", "production"]]) {
    const role = Resources[key].Properties;
    const claims = role.AssumeRolePolicyDocument.Statement[0].Condition.StringEquals;
    assert.equal(claims["token.actions.githubusercontent.com:aud"], "sts.amazonaws.com");
    assert.equal(claims["token.actions.githubusercontent.com:sub"], "repo:Mr-M-Faisal/RescueGrid:environment:" + environment);
    const policy = role.Policies[0].PolicyDocument.Statement;
    if (key === "Deployer") {
      assert.deepEqual(policy.map(s => s.Action), ["ssm:SendCommand", "ssm:GetCommandInvocation"]);
      assert(policy[0].Resource[0]["Fn::Sub"].endsWith(":document/RescueGridRelease"));
      assert(policy[0].Resource[1]["Fn::Sub"].endsWith(":instance/${Instance}"));
    } else {
      assert(policy.flatMap(s => s.Action).every(a => a.startsWith("ecr:")));
      assert.equal(policy[1].Resource.length, 2);
    }
  }
});
test("Trusted deployment contract rejects incomplete, mutated or mismatched road data",()=>{
 const dir=".local/test-graph-"+randomUUID();
 fs.mkdirSync(dir,{recursive:true});
 assert.throws(()=>fingerprint(dir));
 for(const name of graphNames)fs.writeFileSync(dir+"/"+name,"synthetic");
 const hash=fingerprint(dir);
 verifyGraph(hash,dir);
 fs.appendFileSync(dir+"/"+graphNames.at(-1),"changed");
 assert.throws(()=>verifyGraph(hash,dir));
 const r={tag:"b".repeat(40),contract:contract(),graph:hash};
 assert(compatible(r,r));
 assert(!compatible(null,r));
 assert(!compatible(r,{...r,contract:"changed"}));
 assert(!compatible(r,{...r,graph:fingerprint(dir)}));
});
test("Only digest-pinned images for the expected repositories are accepted",()=>{
 const env={RG_ACCOUNT:"0".repeat(12),AWS_REGION:"ap-south-1",RG_BUCKET:"synthetic-test"};
 const digest="sha256:"+"b".repeat(64);
 assert(imageReference(env,"api",digest).endsWith("/rescuegrid-api@"+digest));
 assert.throws(()=>settings({...env,AWS_REGION:""}));
 assert.throws(()=>imageReference(env,"other",digest));
 assert.throws(()=>imageReference(env,"web","latest"));
});
test("Failed health checks roll back only a compatible deployment and report failure", () => {
  const previous = { tag: "a".repeat(40), contract: "same", graph: "city" };
  const next = { ...previous, tag: "b".repeat(40) };
  const steps = [];
  const stage = release => steps.push("stage " + release.tag[0]);
  const deploy = (action, release) => {
    steps.push(action + " " + release.tag[0]);
    if (action === "promote") throw Error("unhealthy");
  };
  assert.throws(() => switchRelease("promote", next, previous, stage, deploy), /unhealthy/);
  assert.deepEqual(steps, ["stage b", "promote b", "stage a", "rollback a"]);
  steps.length = 0;
  const changed = {...next, contract:"new migration"};
  assert.throws(() => switchRelease("promote", changed, previous, stage, deploy), /unhealthy/);
  assert.throws(() => switchRelease("rollback", previous, changed, stage, deploy), /schema/);
  assert.deepEqual(steps, ["stage b", "promote b"]);
});
test("CloudPulse uses only authorized HTTPS probes, checks response and avoids duplicates",async()=>{
 const store=[];
 const host="demo.example",origin="https://monitor.example",session=randomUUID();
 const call=async(url,o)=>{
  assert.equal(url,origin+"/api/v1/monitors");
  assert.equal(o.redirect,"error");
  if(o.method==="GET")return {status:200,json:()=>({monitors:store})};
  const monitor=JSON.parse(o.body);
  assert(!o.body.includes(session));
  assert(!monitor.emailEnabled);
  assert(monitor.authorized);
  store.push(monitor);
  return {status:201,json:()=>({monitor})};
 };
 for(let i=0;i<2;i++)await register(host,origin,session,call);
 assert.deepEqual(store,monitors(host));
 assert.equal(store.length,2);
 await assert.rejects(register(host,"http://monitor.example",session,call));
 await assert.rejects(register(host,origin,session,async()=>({status:401})));
});
test("AWS release is manual with main, opt-in and separate environment gates",()=>{
 const workflow=fs.readFileSync(".github/workflows/release.yml","utf8");
 assert.match(workflow,/workflow_dispatch:/);
 assert.doesNotMatch(workflow,/^\s*(push|pull_request|schedule):/m);
 for(const s of ["refs/heads/main","RG_ENABLE_RELEASE","environment: production","environment: publisher","id-token: write","needs.checks.result == 'success'"])assert(workflow.includes(s));
 assert(!fs.readFileSync(".github/workflows/ci.yml","utf8").includes("id-token: write"));
});
