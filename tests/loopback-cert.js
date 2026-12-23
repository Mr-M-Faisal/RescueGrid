// Generate a disposable loopback identity for automated Edge tests only.
// No trust-store writes. Never replace a user's existing TLS material.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
const cwd = ".local/tls";
mkdirSync(cwd, { recursive: true });
if (existsSync(cwd + "/server.key") || existsSync(cwd + "/server.crt"))
  throw Error(
    "TLS files already exist. Keep or back up the existing identity.",
  );
const gitOpenSSL = "C:/Program Files/Git/usr/bin/openssl.exe";
writeFileSync(
  cwd + "/loopback.cnf",
  `[req]
prompt=no
distinguished_name=subject
x509_extensions=extensions
[subject]
CN=RescueGrid loopback test
[extensions]
subjectAltName=IP:127.0.0.1
basicConstraints=critical,CA:FALSE
extendedKeyUsage=serverAuth
`,
  { flag: "wx" },
);
execFileSync(
  existsSync(gitOpenSSL) ? gitOpenSSL : "openssl",
  [
    "req",
    "-new",
    "-x509",
    "-newkey",
    "rsa:2048",
    "-nodes",
    "-days",
    "14",
    "-config",
    "loopback.cnf",
    "-keyout",
    "server.key",
    "-out",
    "server.crt",
  ],
  { cwd, stdio: "ignore", windowsHide: true },
);
console.log("Loopback test certificate written under ignored .local/tls");
