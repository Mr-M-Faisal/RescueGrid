// Standalone research exhibit. Keep this independent of the PWA and its sessions.
import { reportConditions } from "../../shared/contracts/index.js";
import { policies } from "../experiments/study.js";
const escape = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const measures = [
  ["reached", "Within six minutes", "%"],
  ["unserved", "Unserved", "%"],
  ["median", "Median arrival", " s"],
  ["p90", "90th percentile arrival", " s"],
  ["empty", "Empty distance", " km"],
];
const number = (n) => n.toFixed(2);
const signed = (n) => (n > 0 ? "+" : "") + number(n);
export function renderReport(rows, zones, digest) {
  const sections = reportConditions
    .map((condition, i) => {
      const metrics = new Map(
        rows
          .filter((row) => row[0] === condition)
          .map(([, key, ...values]) => [key, values]),
      );
      const table = measures
        .map(([key, title, unit]) => {
          const [a, b, c, d, delta, lo, hi] = metrics.get(key);
          const units = unit === "%" ? " pp" : unit;
          return `<tr><th scope="row">${title}</th>${[a, b, c, d].map((value) => "<td>" + number(value) + unit + "</td>").join("")}<td>${signed(delta)}${units}</td><td>${signed(lo)} to ${signed(hi)}${units}</td></tr>`;
        })
        .join("");
      const changes = zones
        .filter((row) => row[0] === condition)
        .map(([, name, , , c, d]) => ({ name, c, d, delta: d - c }))
        .sort((a, b) => b.delta - a.delta);
      const scale = Math.max(1, ...changes.map((z) => Math.abs(z.delta)));
      const bars = changes
        .map(
          ({ name, c, d, delta }) =>
            `<li><b>${escape(name)}</b><span>${number(c)} → ${number(d)}%</span><div aria-hidden="true"><i class="${delta < 0 ? "loss" : "gain"}" style="width:${(Math.abs(delta) * 50) / scale}%"></i></div><strong>${signed(delta)} pp</strong></li>`,
        )
        .join("");
      return `<input type="radio" name="condition" id="c${i}" ${i === 0 ? "checked" : ""}><label for="c${i}">${condition}</label>
 <section><h2>${condition}</h2><div tabindex="0" role="region" aria-label="Policy comparison"><table><thead><tr><th scope="col">Measure</th>${policies.map((k) => "<th scope=col>" + k + "</th>").join("")}<th scope="col">D minus C</th><th scope="col">Paired 95% interval</th></tr></thead><tbody>${table}</tbody></table></div>
 <h3>Six-minute coverage by zone</h3><p>Joint dispatch (C) → standby reviews (D). Bars show percentage point changes around zero, scaled to the largest absolute change in this scenario.</p><ul>${bars}</ul></section>`;
    })
    .join("");
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>RescueGrid · Policy comparison</title>
 <style>
 *{box-sizing:border-box} body{margin:auto;max-width:68rem;padding:5vw 4%;background:#f5f8f7;color:#153637;font:1rem/1.5 system-ui,sans-serif;font-variant-numeric:tabular-nums}
 header{color:#00685e;font-weight:750}h1{font-size:clamp(2rem,4vw,3.6rem);letter-spacing:-.05em;line-height:1.1;margin:.4em 0}p{max-width:74ch;color:#405755}
 main{display:flex;flex-wrap:wrap;gap:.5rem;margin:2rem 0}input{position:absolute;opacity:0;width:1px}label{border:1px solid #51726c;border-radius:1.5rem;padding:.55rem 1rem;cursor:pointer;font-weight:600}
 input:checked+label{color:white;background:#00685e}input:focus-visible+label{outline:3px solid #c25825;outline-offset:3px}
 section{order:1;display:none;width:100%;background:white;border:1px solid #d3e0db;border-radius:1rem;padding:2.3%}input:checked+label+section{display:block}
 section>div{overflow:auto}table{border-collapse:collapse;width:100%;font-size:.92rem}th,td{white-space:nowrap;text-align:right;padding:.6rem;border-bottom:1px solid #d7e6e0}th:first-child{text-align:left}thead{background:#e3f1eb}
 ul{padding:0}li{display:grid;grid-template-columns:9rem 9rem 1fr 6rem;gap:1rem;align-items:center;padding:.4rem;font-size:.92rem}li div{position:relative;height:.9rem;background:linear-gradient(to right,#edf3f1 49.8%,#5d7673 49.8% 50.2%,#edf3f1 50.2%)}i{position:absolute;height:100%}.gain{left:50%;background:#00796b}.loss{right:50%;background:#b34d26}strong{text-align:right}small{overflow-wrap:anywhere}
 @media(max-width:700px){li{grid-template-columns:1fr auto;gap:.25rem}li div{grid-column:1}}
 @media print{body{padding:0;font-size:10pt}label,input{display:none}main,section{display:block;break-inside:avoid}section{break-before:page}td,th{font-size:8pt;padding:.3rem}}
 </style><header>RescueGrid / Faisalabad · Academic simulation</header>
 <h1>Where does standby coverage improve?</h1>
 <p>Compare 10,000 synthetic calls across 20 matched seeds. The same four ambulances start at the same stations in each trial.</p>
 <p>A chooses the nearest unit by distance. B uses road time. C jointly assigns simultaneous calls. D adds standby reviews every 30 minutes.</p>
 <main>${sections}</main>
 <p>Arrival times average per-run percentiles among served calls. Coverage and unserved rates include every call. Paired intervals use 2,000 bootstrap samples. One synthetic demand profile cannot establish real-world effectiveness.</p>
 <small>Input SHA-256 · ${digest}</small></html>`;
}
