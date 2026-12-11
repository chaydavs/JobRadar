/**
 * Job Radar v2 UI theme — light, airy, hint of sunshine.
 * Display-only tokens; scoring/filter behavior lives in lib/parser.js
 * and scripts/*.py and is untouched by this file.
 */
export const T = {
  // Warm neutrals
  bg: "#FBF7EF",
  surface: "#FFFFFF",
  surfaceWarm: "#FFFDF8",
  surfaceSoft: "#FFF6E3",
  chipIdle: "#F6EFE0",
  border: "#ECE1CC",
  borderSoft: "#F1E8D5",

  // Text (warm charcoal, easy on the eyes)
  text: "#2E2A24",
  textSoft: "#57503F",
  muted: "#7E7663",
  faint: "#A79C86",

  // Sunshine accent, used sparingly
  sun: "#F2B01E",
  sunDeep: "#B97A08", // readable amber for text on light bg
  sunSoft: "#FEF3C7",
  sunBorder: "#F5D67A",
  onSun: "#3D2C04",

  // Semantic
  green: "#0E9F6E",
  greenSoft: "rgba(14,159,110,0.10)",
  greenBorder: "rgba(14,159,110,0.32)",
  blue: "#2F7FC4",
  blueSoft: "rgba(47,127,196,0.10)",
  blueBorder: "rgba(47,127,196,0.32)",
  red: "#D64545",
  redSoft: "rgba(214,69,69,0.09)",
  redBorder: "rgba(214,69,69,0.30)",

  shadow: "0 1px 2px rgba(122, 90, 20, 0.05), 0 4px 14px rgba(122, 90, 20, 0.04)",
  shadowHover: "0 2px 4px rgba(122, 90, 20, 0.07), 0 10px 24px rgba(122, 90, 20, 0.08)",

  sans: "'Space Grotesk', system-ui, sans-serif",
  display: "'Outfit', 'Space Grotesk', sans-serif",
  mono: "'JetBrains Mono', monospace",
};

/** Lane colors tuned for a light background (display only). */
export const LANE_COLORS = {
  "startup-data": "#E86A17",
  "product-ds": "#7C5CD6",
  "data-eng": "#0E7FA8",
  "quant-data": "#0E9F6E",
};

export const laneColor = (lane, fallback = "#7E7663") =>
  LANE_COLORS[lane] ?? fallback;
