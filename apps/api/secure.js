import { readFileSync } from "node:fs";
import { createServer } from "node:https";
import { isIPv4 } from "node:net";
import { X509Certificate } from "node:crypto";
import next from "next";

// Explicit private interface only. Never bind the demonstration to all interfaces.
export async function secureServer(api) {
  const host = process.env.RG_HOST || "127.0.0.1";
  if (
    !isIPv4(host) ||
    !(
      /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host) ||
      host === "127.0.0.1"
    )
  )
    throw Error("Choose a private IPv4 address or loopback for RG_HOST");
  const port = 3443;
  const origin = "https://" + host + ":" + port;
  const cert = readFileSync(".local/tls/server.crt");
  const leaf = new X509Certificate(cert);
  if (
    !leaf.checkIP(host) ||
    Date.parse(leaf.validTo) <= Date.now() ||
    Date.parse(leaf.validFrom) > Date.now()
  )
    throw Error("Check certificate dates and IP address");
  const web = next({ dev: false, dir: "apps/web", hostname: host, port });
  await web.prepare();
  const handle = web.getRequestHandler();
  const server = createServer(
    { key: readFileSync(".local/tls/server.key"), cert, minVersion: "TLSv1.2" },
    (req, res) => {
      if (req.headers.host !== host + ":" + port) {
        res.writeHead(421).end();
        return;
      }
      if (req.url.startsWith("/api/")) {
        req.url = req.url.slice(4);
        return api(req, res);
      }
      return handle(req, res);
    },
  );
  return { server, origin, host, port };
}
