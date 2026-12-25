import fs from "node:fs";
import {createHash} from "node:crypto";
import {join} from "node:path";
import {pathToFileURL} from "node:url";

export const graphNames = ["","cnbg","cnbg_to_ebg","datasource_names","ebg","ebg_nodes","edges","enw","fileIndex","geometry","hsgr","icd","maneuver_overrides","names","nbg_nodes","properties","ramIndex","restrictions","timestamp","tld","tls","turn_duration_penalties","turn_penalties_index","turn_weight_penalties"].map(e=>"city.osrm"+(e?"."+e:""));
export function fingerprint(dir=".local/routing"){
  const h=createHash("sha256").update("osrm-v5.25.0/car/ch\n");
  const present = fs.readdirSync(dir).filter(name => name === "city.osrm" || name.startsWith("city.osrm."));
  if (present.length !== graphNames.length || present.some(name => !graphNames.includes(name)))
    throw Error("Unexpected or incomplete routing graph");
  for(const name of graphNames){
    const file=join(dir,name);
    const info=fs.lstatSync(file);
    if(!info.isFile() || !info.size) throw Error("Invalid routing file "+name);
    h.update(name+" "+info.size+"\n").update(fs.readFileSync(file));
  }
  return h.digest("hex");
}
export function verifyGraph(expected,dir){
  if(!/^[a-f0-9]{64}$/.test(expected??"") || fingerprint(dir)!==expected) throw Error("Routing graph integrity check failed");
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)console.log(fingerprint());
