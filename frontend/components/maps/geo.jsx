"use client";
import { useTranslate } from "@/context/locale";

import { useEffect, useRef, useState } from "react";
import { areas, bounds } from "../../../shared/contracts";

export function within([lng, lat]) {
  return (
    lng >= bounds[0] && lat >= bounds[1] && lng <= bounds[2] && lat <= bounds[3]
  );
}
const lines = [];
for (let n = -40; n <= 40; n++) {
  lines.push(
    [
      [72.92, 31.35 + n * 0.006],
      [73.28, 31.49 + n * 0.006],
    ],
    [
      [73.16 + n * 0.007, 31.29],
      [73 + n * 0.007, 31.57],
    ],
  );
}
const avenues = [];
for (let i = 0; i < 8; i++)
  avenues.push([
    areas["Clock Tower"],
    [
      73.079 + 0.15 * Math.cos((i * Math.PI) / 4),
      31.418 + 0.15 * Math.sin((i * Math.PI) / 4),
    ],
  ]);
const feature = (coordinates, type = "MultiLineString") => ({
  type: "geojson",
  data: { type: "Feature", properties: {}, geometry: { type, coordinates } },
});
const parks = [
  [73.055, 31.429],
  [73.092, 31.4],
  [73.114, 31.438],
  [73.06, 31.407],
  [73.087, 31.432],
].map(([x, y]) => [
  [
    [x, y],
    [x + 0.007, y + 0.003],
    [x + 0.004, y + 0.01],
    [x - 0.003, y + 0.007],
    [x, y],
  ],
]);
const style = {
  version: 8,
  sources: {
    parks: feature(parks, "MultiPolygon"),
    avenues: feature(avenues),
    canal: feature([
      [
        [73.084, 31.51],
        [73.126, 31.446],
        [73.127, 31.43],
        [73.15, 31.409],
        [73.16, 31.37],
      ],
    ]),
    grid: {
      type: "geojson",
      data: {
        type: "Feature",
        properties: {},
        geometry: { type: "MultiLineString", coordinates: lines },
      },
    },
    streets: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      maxzoom: 19,
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>',
    },
  },
  layers: [
    {
      id: "land",
      type: "background",
      paint: { "background-color": "#deeae4" },
    },
    {
      id: "roads",
      type: "line",
      source: "grid",
      paint: { "line-color": "#f9fcfa", "line-width": 2 },
    },
    {
      id: "parks",
      type: "fill",
      source: "parks",
      paint: { "fill-color": "#b6daba" },
    },
    {
      id: "avenues",
      type: "line",
      source: "avenues",
      paint: { "line-color": "#ffffff", "line-width": 6 },
    },
    {
      id: "canal",
      type: "line",
      source: "canal",
      paint: { "line-color": "#8ecddd", "line-width": 9 },
    },
    {
      id: "streets",
      type: "raster",
      source: "streets",
      layout: { visibility: "none" },
    },
  ],
};
export default function Geo({ pins = [], pick, focus, line }) {
  const tr = useTranslate();

  const lastPositions = useRef(new Map());
  const root = useRef(null),
    click = useRef(null);
  click.current = pick;
  const [view, set] = useState(null),
    [failed, fail] = useState(false),
    [streets, toggle] = useState(false),
    [tileError, failTiles] = useState(false);
  const x = focus?.[0],
    y = focus?.[1];
  useEffect(() => {
    let active = true,
      map;
    import("maplibre-gl")
      .then(({ default: gl }) => {
        if (!active) return;
        map = new gl.Map({
          container: root.current,
          style,
          center: [73.098, 31.423],
          zoom: 11.1,
          maxBounds: [
            [72.84, 31.21],
            [73.36, 31.65],
          ],
          maxZoom: 18,
          dragRotate: false,
        });
        map.addControl(new gl.NavigationControl({ showCompass: false }));
        map.on("load", () => {
          if (active) set({ map, gl });
        });
        map.on("error", (e) => {
          if (active && e.sourceId === "streets") {
            failTiles(true);
            toggle(false);
            map.setLayoutProperty("streets", "visibility", "none");
          }
        });
        map.on("click", (e) => {
          const pos = e.lngLat.toArray();
          if (within(pos)) click.current?.(pos);
        });
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
      map?.remove();
    };
  }, []);
  useEffect(() => {
    if (!view) return;
    const map = view.map;
    const data = {
      type: "FeatureCollection",
      features: line
        ? [
            {
              type: "Feature",
              properties: {},
              geometry: { type: "LineString", coordinates: line },
            },
          ]
        : [],
    };
    if (map.getSource("journey")) map.getSource("journey").setData(data);
    else {
      map.addSource("journey", { type: "geojson", data });
      map.addLayer({
        id: "journey",
        type: "line",
        source: "journey",
        paint: { "line-color": "#365bce", "line-width": 5 },
      });
    }
  }, [view, line]);
  useEffect(() => {
    if (view && x && y) view.map.easeTo({ center: [x, y], duration: 350 });
  }, [view, x, y]);
  useEffect(() => {
    if (!view) return;
    const frames = new Map(),
      positions = new Map();
    const markers = [
      ...Object.entries(areas).map(([name, pos]) => ({
        name,
        pos,
        kind: "place",
      })),
      ...pins,
    ].map(({ name, pos, kind, select, unit, sample }) => {
      const el = document.createElement(select ? "button" : "span");
      el.className = "geoMark " + kind;
      el.textContent = tr(name);
      if (select) {
        el.type = "button";
        el.onclick = (e) => {
          e.stopPropagation();
          select();
        };
      }
      const previous = unit && lastPositions.current.get(unit);
      const marker = new view.gl.Marker({ element: el })
        .setLngLat(previous || pos)
        .addTo(view.map);
      function positioned() {
        if (unit && sample) {
          el.dataset.vehicle = unit;
          el.dataset.sample = sample;
        }
      }
      if (unit) positions.set(unit, pos);
      if (previous && (pos[0] !== previous[0] || pos[1] !== previous[1])) {
        const start = window.performance.now();
        function draw(now) {
          const t = window.matchMedia("(prefers-reduced-motion: reduce)")
            .matches
            ? 1
            : Math.min(1, Math.max(0, (now - start) / 600));
          marker.setLngLat(
            pos.map((value, i) => previous[i] + (value - previous[i]) * t),
          );
          if (t < 1) frames.set(unit, window.requestAnimationFrame(draw));
          else positioned();
        }
        frames.set(unit, window.requestAnimationFrame(draw));
      } else positioned();
      return marker;
    });
    lastPositions.current = positions;
    return () => {
      frames.forEach((frame) => window.cancelAnimationFrame(frame));
      markers.forEach((m) => m.remove());
    };
  }, [view, pins, tr]);
  return (
    <div className="atlas">
      <div
        className="geo"
        ref={root}
        aria-label={tr("Faisalabad simulation map")}
      />
      {failed && (
        <div
          className="flat"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            pick?.([
              bounds[0] +
                ((e.clientX - r.left) / r.width) * (bounds[2] - bounds[0]),
              bounds[3] -
                ((e.clientY - r.top) / r.height) * (bounds[3] - bounds[1]),
            ]);
          }}
        >
          {pins.map(({ name, pos, kind, select }) => (
            <button
              key={name}
              type="button"
              className={"geoMark " + kind}
              style={{
                left:
                  (100 * (pos[0] - bounds[0])) / (bounds[2] - bounds[0]) + "%",
                top:
                  (100 * (bounds[3] - pos[1])) / (bounds[3] - bounds[1]) + "%",
              }}
              onClick={(e) => {
                e.stopPropagation();
                select?.();
              }}
            >
              {tr(name)}
            </button>
          ))}
        </div>
      )}
      {line && (
        <p>
          {tr("OSRM driving route /")}{" "}
          <a href="https://www.openstreetmap.org/copyright">
            {tr("OpenStreetMap contributors (ODbL)")}
          </a>
        </p>
      )}
      <div className="mapFoot">
        <span>
          {tr(
            failed
              ? "Coordinate grid • WebGL unavailable"
              : streets
                ? "OpenStreetMap"
                : tileError
                  ? "Streets unavailable - simulated grid"
                  : "Faisalabad • Simulated grid",
          )}
        </span>
        {view && !process.env.NEXT_PUBLIC_HOSTED && (
          <button
            type="button"
            title={tr(
              "Street tiles request the visible map area from OpenStreetMap",
            )}
            onClick={() => {
              failTiles(false);
              view.map.setLayoutProperty(
                "streets",
                "visibility",
                streets ? "none" : "visible",
              );
              toggle(!streets);
            }}
          >
            {tr(streets ? "Local grid" : "Load OSM streets")}
          </button>
        )}
      </div>
    </div>
  );
}
