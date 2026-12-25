"use client";
import { useTranslate } from "@/context/locale";

import { motion, useReducedMotion } from "motion/react";
import { Ambulance, Plus, MapPin, LocateFixed } from "lucide-react";
export default function City() {
  const tr = useTranslate();
  const reduced = useReducedMotion();

  return (
    <div
      className="city"
      role="img"
      aria-label={tr("Illustrative dispatch route through Faisalabad")}
    >
      <svg viewBox="0 0 540 480" preserveAspectRatio="xMidYMid slice">
        <defs>
          <pattern
            id="blocks"
            width="104"
            height="82"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(-24)"
          >
            <path
              stroke="var(--road)"
              fill="none"
              strokeWidth="3"
              d="M0 0H104V82H0Z M0 26H104M0 53H104M37 0V53M67 26V82M18 53V82"
            />
            <path
              d="M8 10H28M50 10H95M10 39H28M48 39H57M79 65H95"
              stroke="var(--block)"
              strokeWidth="9"
            />
          </pattern>
        </defs>
        <rect width="540" height="480" fill="url(#blocks)" />
        <path
          fill="var(--park)"
          d="M45 104l68 -31 24 52 -68 31z M315 323l74 -34 38 61 -68 32z M175 379l38 -18 37 81 -38 18z M290 68l44 -20 16 35 -44 20z"
        />
        <path
          d="M450 -10 Q412 102 461 190 T460 352L399 494"
          fill="none"
          stroke="#75c7db"
          opacity=".72"
          strokeWidth="17"
        />
        {[11, 6].map((w) => (
          <path
            key={w}
            d="M-10 95L239 219L565 380M-20 338L239 219L548 78M144 -10L239 219L360 500M-20 198L239 219L550 242M55 500L239 219L406 -20M0 407L405 222L540 160 M28 -20L239 435L540 296 M280 -10L363 164L549 255 M239 178a41 41 0 1 0 .1 0"
            stroke={w === 11 ? "var(--block)" : "var(--road)"}
            strokeWidth={w}
            fill="none"
          />
        ))}
        <g fill="var(--muted)" fontSize="12" fontWeight="600" letterSpacing="1">
          <text x="206" y="291">
            {tr("CLOCK TOWER")}
          </text>
          <text x="52" y="182">
            {tr("JINNAH COLONY")}
          </text>
          <text x="341" y="380">
            {tr("D GROUND")}
          </text>
          <text transform="translate(484 168) rotate(66)">
            {tr("CANAL ROAD")}
          </text>
        </g>
        <path
          d="M109 350L172 321L200 280L205 242Q190 210 218 186L197 143L293 100L314 147L389 113"
          stroke="var(--road)"
          strokeWidth="12"
          fill="none"
        />
        <motion.path
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: reduced ? 0 : 1.6 }}
          d="M109 350L172 321L200 280L205 242Q190 210 218 186L197 143L293 100L314 147L389 113"
          fill="none"
          stroke="#009c80"
          strokeWidth="6"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <circle
          cx="239"
          cy="219"
          r="11"
          fill="#92bdad"
          stroke="white"
          strokeWidth="4"
        />
      </svg>
      <div className="maplabel">
        <LocateFixed size={16} /> {tr("Faisalabad, PK")}
      </div>
      <div className="pin ambulance">
        <Ambulance />
        <small>{tr("RG-01")}</small>
      </div>
      <div className="pin alert">
        <MapPin />
        <small>{tr("Test incident")}</small>
      </div>
      <div className="pin hospital">
        <Plus strokeWidth={4} />
      </div>
      <div className="legend">
        <b /> {tr("Simulated route")}
      </div>
    </div>
  );
}
