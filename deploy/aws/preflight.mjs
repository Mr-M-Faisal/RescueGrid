// Read-only. Run alongside lightsail.json in an authenticated AWS CloudShell.
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
const template = readFileSync(
  new URL("./lightsail.json", import.meta.url),
  "utf8",
);
const params = JSON.parse(template).Parameters;
export function check(
  [region, key, cidr, bundle = params.Bundle.Default],
  invoke,
) {
  if (
    !/^[a-z]{2}(-[a-z]+)+-\d+$/.test(region || "") ||
    !/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(key || "") ||
    !new RegExp("^" + params.OperatorCidr.AllowedPattern + "$").test(cidr) ||
    !params.Bundle.AllowedValues.includes(bundle)
  )
    throw Error(
      "Supply region, Lightsail key name, presenter IPv4/32 and optional bundle ID",
    );
  const aws = (...args) =>
    invoke(["--region", region, "--output", "json", "--no-cli-pager", ...args]);
  aws("sts", "get-caller-identity");
  aws("cloudformation", "validate-template", "--template-body", template);
  const { keyPair } = aws("lightsail", "get-key-pair", "--key-pair-name", key);
  if (keyPair?.name !== key) throw Error("Regional Lightsail key not found");
  const { blueprints } = aws("lightsail", "get-blueprints");
  if (
    !blueprints.some(
      (b) => b.isActive && b.blueprintId === params.Blueprint.Default,
    )
  )
    throw Error("Ubuntu blueprint unavailable");
  const { bundles } = aws("lightsail", "get-bundles");
  const plan = bundles.find((b) => b.bundleId === bundle && b.isActive);
  if (
    !plan ||
    plan.ramSizeInGb < 4 ||
    !Number.isFinite(plan.price) ||
    !plan.supportedPlatforms?.includes("LINUX_UNIX")
  )
    throw Error("Check active Linux bundle, memory and regional price");
  return {
    region,
    bundle,
    monthlyListPriceUSD: plan.price,
    memoryGB: plan.ramSizeInGb,
    cpus: plan.cpuCount,
    diskGB: plan.diskSizeInGb,
    audience: params.Audience.Default,
  };
}
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  console.log(
    check(process.argv.slice(2), (args) =>
      JSON.parse(execFileSync("aws", args, { encoding: "utf8" })),
    ),
  );
  console.log(
    "Read-only checks complete. Confirm credits, capacity and billing before provisioning.",
  );
}
