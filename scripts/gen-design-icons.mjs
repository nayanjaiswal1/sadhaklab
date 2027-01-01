import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const [logosDir] = process.argv.slice(2);
if (!logosDir) throw new Error("usage: node scripts/gen-design-icons.mjs <folder with simple-icons and svgpath installed>");
const root = resolve(import.meta.dirname, "..");
const svgpath = createRequire(join(resolve(logosDir), "x.js"))("svgpath");
const LUCIDE = join(root, "frontend/node_modules/lucide-react/dist/esm/icons");
const LOGOS = join(resolve(logosDir), "node_modules/simple-icons");

const GLYPHS = [
  "monitor", "smartphone", "user", "globe", "earth", "split", "waypoints", "server", "box", "cog", "database", "zap", "list-ordered",
  "radio-tower", "hard-drive", "search", "lock", "gauge", "clock", "bell", "mail", "credit-card", "webhook", "activity",
  "scroll-text", "cable", "shield", "cloud", "brain", "archive", "square-function", "table-2", "warehouse", "video",
];
const PRODUCTS = [
  "postgresql", "mysql", "mongodb", "redis", "apachecassandra", "cockroachlabs", "neo4j", "clickhouse", "influxdb", "snowflake",
  "elasticsearch", "apachekafka", "rabbitmq", "natsdotio", "apachepulsar", "celery", "temporal", "apachespark", "apacheflink",
  "apacheairflow", "nginx", "haproxy", "traefikproxy", "kong", "envoyproxy", "istio", "cloudflare", "docker", "kubernetes",
  "terraform", "consul", "etcd", "prometheus", "grafana", "opentelemetry", "sentry", "datadog", "react", "nextdotjs", "nodedotjs",
  "django", "fastapi", "springboot", "go", "graphql", "firebase", "supabase", "googlecloud", "auth0", "keycloak", "stripe",
  "githubactions", "jenkins",
];
const SCALE = 10;
const STEPS = 10;
const TOLERANCE = 0.07;

function flatten(d) {
  const subpaths = [];
  let points = [];
  let at = [0, 0];
  const curve = (f) => { for (let i = 1; i <= STEPS; i++) points.push(f(i / STEPS)); };
  svgpath(d).abs().unshort().unarc().iterate(([op, ...n]) => {
    if (op === "M") { if (points.length > 1) subpaths.push(points); points = [n]; }
    const [ax, ay] = at;
    if (op === "L") points.push(n);
    if (op === "H") points.push([n[0], ay]);
    if (op === "V") points.push([ax, n[0]]);
    if (op === "C") curve((t) => [0, 1].map((k) => (1 - t) ** 3 * at[k] + 3 * (1 - t) ** 2 * t * n[k] + 3 * (1 - t) * t * t * n[k + 2] + t ** 3 * n[k + 4]));
    if (op === "Q") curve((t) => [0, 1].map((k) => (1 - t) ** 2 * at[k] + 2 * (1 - t) * t * n[k] + t * t * n[k + 2]));
    if (op === "Z") { const start = points[0]; points.push(start); subpaths.push(points); points = [start]; }
    at = points[points.length - 1];
  });
  if (points.length > 1) subpaths.push(points);
  return subpaths;
}

function thin(points) {
  if (points.length < 3) return points;
  const [a, b] = [points[0], points[points.length - 1]];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let far = 0;
  let at = 0;
  points.forEach((p, i) => {
    const dist = len < 1e-6 ? Math.hypot(p[0] - a[0], p[1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / len;
    if (dist > far) { far = dist; at = i; }
  });
  return far <= TOLERANCE ? [a, b] : [...thin(points.slice(0, at + 1)).slice(0, -1), ...thin(points.slice(at))];
}

const numbers = (points) => points.flat().map((v) => Math.round(v * SCALE));

function attrsToPath(tag, a) {
  const n = (k) => Number(a[k] ?? 0);
  if (tag === "path") return a.d;
  if (tag === "line") return `M${n("x1")} ${n("y1")}L${n("x2")} ${n("y2")}`;
  if (tag === "circle" || tag === "ellipse") {
    const [cx, cy, rx, ry] = [n("cx"), n("cy"), n(a.r ? "r" : "rx"), n(a.r ? "r" : "ry")];
    return `M${cx - rx} ${cy}A${rx} ${ry} 0 1 1 ${cx + rx} ${cy}A${rx} ${ry} 0 1 1 ${cx - rx} ${cy}Z`;
  }
  if (tag === "rect") {
    const [x, y, w, h, r] = [n("x"), n("y"), n("width"), n("height"), n("rx")];
    return `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
  }
  if (tag === "polyline" || tag === "polygon") return `M${a.points}${tag === "polygon" ? "Z" : ""}`;
  throw new Error(`unknown shape ${tag}`);
}

const icons = {};
for (const name of GLYPHS) {
  const source = readFileSync(join(LUCIDE, `${name}.mjs`), "utf8");
  const { node } = new Function(`return ${source.match(/__iconData = (\{[\s\S]*?\n\});/)[1]}`)();
  icons[name] = { strokes: node.flatMap(([tag, a]) => flatten(attrsToPath(tag, a))).map((p) => numbers(thin(p))) };
}

const logos = await import(pathToFileURL(join(LOGOS, "index.mjs")).href);
for (const slug of PRODUCTS) {
  const logo = Object.values(logos).find((l) => l.slug === slug);
  const loops = flatten(logo.path).map((p) => {
    const closed = p[0][0] === p[p.length - 1][0] && p[0][1] === p[p.length - 1][1] ? p : [...p, p[0]];
    return thin(closed);
  }).filter((p) => p.length > 3);
  const merged = [...loops.flat(), ...loops.map((p) => p[0]).reverse()];
  icons[slug] = { color: `#${logo.hex.toLowerCase()}`, fill: numbers(merged) };
}

const body = Object.entries(icons).map(([name, icon]) => `  ${JSON.stringify(name)}: ${JSON.stringify(icon)},`).join("\n");
writeFileSync(join(root, "frontend/lib/courses/design-icons.ts"), `export type DesignIcon = { strokes: number[][] } | { color: string; fill: number[] };

export const DESIGN_ICON_SIZE = ${24 * SCALE};

export const DESIGN_ICONS = {
${body}
} satisfies Record<string, DesignIcon>;

export type DesignIconName = keyof typeof DESIGN_ICONS;
`);
console.log(Object.keys(icons).length, "icons");
