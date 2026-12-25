import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { check } from "../../deployment/aws/preflight.mjs";
const template = JSON.parse(readFileSync("deployment/aws/lightsail.json", "utf8"));
test("Lightsail restricts SSH and defaults to presenter-only HTTPS", () => {
  const { Host, Address } = template.Resources;
  const ports = Host.Properties.Networking.Ports;
  assert.deepEqual(
    ports.map((p) => [p.Protocol, p.FromPort, p.ToPort]),
    [
      ["tcp", 22, 22],
      ["tcp", 80, 80],
      ["tcp", 443, 443],
    ],
  );
  assert.deepEqual(ports[0].Cidrs, [{ Ref: "OperatorCidr" }]);
  assert.equal(template.Parameters.Audience.Default, "Operator");
  assert.deepEqual(ports[2].Cidrs, [
    { "Fn::If": ["Publish", "0.0.0.0/0", { Ref: "OperatorCidr" }] },
  ]);
  assert.deepEqual(Address.Properties.AttachedTo, Host.Properties.InstanceName);
  assert.equal(Host.DeletionPolicy, "Retain");
  assert.equal(Host.Properties.UserData, undefined);
  const single = new RegExp(
    "^" + template.Parameters.OperatorCidr.AllowedPattern + "$",
  );
  assert(single.test("203.0.113.8/32"));
  for (const bad of ["999.1.2.3/32", "203.0.113.7/24", "0.0.0.0/0"])
    assert(!single.test(bad));
});
test("AWS preflight is read-only and refuses missing keys or incompatible plans", () => {
  const input = ["ap-south-1", "demo-key", "203.0.113.8/32"];
  const responses = {
    "get-caller-identity": {},
    "validate-template": {},
    "get-key-pair": { keyPair: { name: "demo-key" } },
    "get-blueprints": {
      blueprints: [{ blueprintId: "ubuntu_24_04", isActive: true }],
    },
    "get-bundles": {
      bundles: [
        {
          bundleId: "medium_3_0",
          isActive: true,
          ramSizeInGb: 4,
          price: 24,
          supportedPlatforms: ["LINUX_UNIX"],
        },
      ],
    },
  };
  const calls = [];
  const invoke = (args) => {
    const operation = args[6];
    calls.push(operation);
    assert(Object.hasOwn(responses, operation));
    return responses[operation];
  };
  assert.equal(check(input, invoke).audience, "Operator");
  assert.deepEqual(calls, Object.keys(responses));
  assert.throws(
    () => check(["ap-south-1", "demo-key", "0.0.0.0/0"], invoke),
    /Supply/,
  );
  responses["get-bundles"].bundles[0].isActive = false;
  assert.throws(() => check(input, invoke), /Linux bundle/);
  responses["get-key-pair"] = {};
  assert.throws(() => check(input, invoke), /key not found/);
});
test("Reject invalid hosted names before creating local credentials", () => {
  for (const name of [
    "https://example.org",
    "bad.test:443",
    "-bad.net",
    "bad.test\nRG_PORT=80",
    "127.0.0.1",
  ]) {
    const r = spawnSync(process.execPath, ["deployment/scripts/deploy.js", "init", name], {
      encoding: "utf8",
    });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /Expected a lowercase DNS hostname/);
  }
});
