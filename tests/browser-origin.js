import { readFileSync } from "node:fs";
import { X509Certificate, createHash } from "node:crypto";
export const tls = process.env.TEST_HTTPS === "1";
export const base = tls ? "https://127.0.0.1:3443" : "http://127.0.0.1:3000";
export const args = ["--enable-unsafe-swiftshader"];
if (tls) {
  const cert = new X509Certificate(readFileSync(".local/tls/server.crt"));
  if (!cert.checkIP("127.0.0.1") || Date.parse(cert.validTo) < Date.now())
    throw Error("Expected valid loopback test certificate");
  const pin = createHash("sha256")
    .update(cert.publicKey.export({ type: "spki", format: "der" }))
    .digest("base64");
  args.push("--ignore-certificate-errors-spki-list=" + pin);
}
