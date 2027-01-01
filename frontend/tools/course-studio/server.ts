import { execFile, spawn } from "node:child_process";
import { createReadStream, existsSync, promises as fs, watch } from "node:fs";
import http, { type IncomingMessage, type ServerResponse } from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { renderModuleMarkdown } from "@/lib/courses/markdown";
import { hashText, knowledgeCheckAnswers, resolveInside, saveFile, splitFrontmatter, StudioError } from "./files";

declare const Bun: { YAML: { parse(source: string): unknown } };

interface ModuleItem {
  path: string;
  title: string;
  kind: "lesson" | "quiz";
  section: string;
}

const run = promisify(execFile);
const here = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(here, "../..");
const repoDir = path.resolve(frontendDir, "..");
const root = path.resolve(process.env.COURSES_DIR ?? path.join(repoDir, "../lms-content/content/bundles"));
const port = Number(process.env.STUDIO_PORT ?? 4600);
const hosts = new Set([`localhost:${port}`, `127.0.0.1:${port}`]);
const publicDirs = ["monaco-vs", "course-media", "course-covers"];
const maxBodyBytes = 4 * 1024 * 1024;
const mimeTypes: Record<string, string> = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ttf": "font/ttf",
};

function toPosix(value: string): string {
  return value.split(path.sep).join("/");
}

function parseYaml(source: string): Record<string, unknown> {
  const parsed = Bun.YAML.parse(source);
  return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
}

function textOr(value: unknown, fallback: string): string {
  return typeof value === "string" && value ? value : fallback;
}

async function listCourses() {
  const entries = await fs.readdir(root, { withFileTypes: true });
  const slugs = entries.filter((e) => e.isDirectory() && existsSync(path.join(root, e.name, "course.yaml"))).map((e) => e.name);
  return Promise.all(
    slugs.map(async (slug) => {
      try {
        const meta = parseYaml(await fs.readFile(path.join(root, slug, "course.yaml"), "utf8"));
        return { slug, title: textOr(meta.title, slug) };
      } catch {
        return { slug, title: slug };
      }
    }),
  );
}

async function courseTree(course: string) {
  await resolveInside(root, `${course}/course.yaml`);
  const courseDir = path.join(root, course);
  const entries = await fs.readdir(courseDir, { recursive: true, withFileTypes: true });
  const files = entries
    .filter((e) => e.isFile())
    .map((e) => toPosix(path.relative(root, path.join(e.parentPath, e.name))))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const isModule = (file: string) => file.startsWith(`${course}/modules/`) && /\.(md|quiz\.yaml)$/.test(file);
  const modules = await Promise.all(
    files.filter(isModule).map(async (file): Promise<ModuleItem> => {
      const kind = file.endsWith(".quiz.yaml") ? "quiz" : "lesson";
      const folder = file.split("/")[2];
      try {
        const text = await fs.readFile(path.join(root, file), "utf8");
        const meta = parseYaml(kind === "quiz" ? text : splitFrontmatter(text).frontmatter);
        return { path: file, kind, title: textOr(meta.title, path.basename(file)), section: textOr(meta.section_title, folder) };
      } catch {
        return { path: file, kind, title: path.basename(file), section: folder };
      }
    }),
  );
  return { modules, files: files.filter((file) => !isModule(file)) };
}

async function changedFiles(): Promise<string[]> {
  const options = { cwd: root, maxBuffer: 16 * 1024 * 1024 };
  const prefix = (await run("git", ["rev-parse", "--show-prefix"], options)).stdout.trim();
  const status = await run("git", ["status", "--porcelain", "-z", "--no-renames", "-uall", "--", "."], options);
  return status.stdout
    .split("\0")
    .filter(Boolean)
    .map((line) => line.slice(3 + prefix.length));
}

async function committedText(file: string): Promise<string> {
  await resolveInside(root, file);
  const options = { cwd: root, maxBuffer: 16 * 1024 * 1024 };
  const tracked = await run("git", ["ls-tree", "--name-only", "HEAD", "--", file], options);
  if (!tracked.stdout.trim()) return "";
  return (await run("git", ["show", `HEAD:./${file}`], options)).stdout;
}

function preview(file: string, text: string) {
  try {
    if (file.endsWith(".quiz.yaml")) return { quiz: parseYaml(text) };
    if (file.endsWith(".md")) {
      const { frontmatter, body } = splitFrontmatter(text);
      return { meta: parseYaml(frontmatter), segments: renderModuleMarkdown(body).segments, answers: knowledgeCheckAnswers(body) };
    }
    if (file.endsWith(".yaml")) parseYaml(text);
    return { plain: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

async function checkCourse(course: string) {
  await resolveInside(root, `${course}/course.yaml`);
  const out = await fs.mkdtemp(path.join(os.tmpdir(), "course-studio-"));
  try {
    const { stdout, stderr } = await run("go", ["run", "./cmd/mf", "build", "--in", path.join(root, course), "--out", out], {
      cwd: path.join(repoDir, "backend"),
      timeout: 300_000,
      maxBuffer: 16 * 1024 * 1024,
    });
    return { ok: true, output: `${stdout}${stderr}`.trim() };
  } catch (error) {
    const failure = error as Error & { code?: string | number; stderr?: string; killed?: boolean };
    if (failure.code === "ENOENT") throw new StudioError(500, "Go is not installed, so the course cannot be checked");
    if (failure.killed) throw new StudioError(504, "The check took longer than 5 minutes and was stopped");
    return { ok: false, output: failure.stderr?.trim() || failure.message };
  } finally {
    await fs.rm(out, { recursive: true, force: true });
  }
}

async function readBody(request: IncomingMessage): Promise<Record<string, string>> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > maxBodyBytes) throw new StudioError(413, "File is too large");
    chunks.push(chunk);
  }
  let body: unknown;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new StudioError(400, "Request body is not valid JSON");
  }
  if (!body || typeof body !== "object" || Object.values(body).some((value) => typeof value !== "string")) {
    throw new StudioError(400, "Request body must hold text fields only");
  }
  return body as Record<string, string>;
}

function required(value: string | null | undefined, name: string): string {
  if (value === null || value === undefined) throw new StudioError(400, `Missing ${name}`);
  return value;
}

async function api(request: IncomingMessage, url: URL): Promise<unknown> {
  const query = (name: string) => required(url.searchParams.get(name), name);
  switch (`${request.method} ${url.pathname}`) {
    case "GET /api/courses":
      return { root, courses: await listCourses() };
    case "GET /api/tree":
      return courseTree(query("course"));
    case "GET /api/changes":
      return { files: await changedFiles() };
    case "GET /api/committed":
      return { text: await committedText(query("path")) };
    case "GET /api/file": {
      const text = await fs.readFile(await resolveInside(root, query("path")), "utf8");
      return { text, hash: hashText(text) };
    }
    case "PUT /api/file": {
      const body = await readBody(request);
      return { hash: await saveFile(root, required(body.path, "path"), required(body.text, "text"), required(body.hash, "hash")) };
    }
    case "POST /api/preview": {
      const body = await readBody(request);
      return preview(required(body.path, "path"), required(body.text, "text"));
    }
    case "POST /api/check":
      return checkCourse(required((await readBody(request)).course, "course"));
    default:
      throw new StudioError(404, "Not found");
  }
}

const listeners = new Set<ServerResponse>();

function subscribe(request: IncomingMessage, response: ServerResponse) {
  response.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store" });
  response.write(": connected\n\n");
  listeners.add(response);
  request.on("close", () => listeners.delete(response));
}

function watchContent() {
  let timer: NodeJS.Timeout | undefined;
  watch(root, { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      for (const listener of listeners) listener.write("data: changed\n\n");
    }, 200);
  });
  setInterval(() => {
    for (const listener of listeners) listener.write(": ping\n\n");
  }, 5_000);
}

async function sendStatic(response: ServerResponse, pathname: string) {
  if (pathname === "/") {
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    response.end(await fs.readFile(path.join(here, "index.html")));
    return;
  }
  const [, folder, ...rest] = decodeURIComponent(pathname).split("/");
  if (!publicDirs.includes(folder)) throw new StudioError(404, "Not found");
  const file = await resolveInside(path.join(frontendDir, "public", folder), rest.join("/"));
  response.writeHead(200, { "Content-Type": mimeTypes[path.extname(file).toLowerCase()] ?? "application/octet-stream" });
  createReadStream(file)
    .on("error", () => response.destroy())
    .pipe(response);
}

async function handle(request: IncomingMessage, response: ServerResponse) {
  try {
    const host = request.headers.host ?? "";
    const origin = request.headers.origin;
    if (!hosts.has(host) || (origin && origin !== `http://${host}`)) throw new StudioError(403, "Only this computer can use Course Studio");
    const url = new URL(request.url ?? "/", `http://${host}`);
    if (url.pathname === "/api/events") return subscribe(request, response);
    if (!url.pathname.startsWith("/api/")) return await sendStatic(response, url.pathname);
    const result = await api(request, url);
    response.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    response.end(JSON.stringify(result));
  } catch (error) {
    if (!(error instanceof StudioError)) console.error(error);
    if (response.headersSent) return response.destroy();
    response.writeHead(error instanceof StudioError ? error.status : 500, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }));
  }
}

if (!existsSync(root)) {
  console.error(`No courses at ${root}\nClone nayanjaiswal1/lms-content next to this repo, or set COURSES_DIR to its content/bundles folder.`);
  process.exit(1);
}

http
  .createServer(handle)
  .on("error", (error: NodeJS.ErrnoException) => {
    console.error(error.code === "EADDRINUSE" ? `Port ${port} is busy. Course Studio may already be open: http://localhost:${port}` : error);
    process.exit(1);
  })
  .listen(port, "127.0.0.1", () => {
    watchContent();
    process.stdout.write(`Course Studio: http://localhost:${port}\nEditing: ${root}\n`);
    if (process.argv.includes("--open") && process.platform === "win32") {
      spawn("cmd", ["/c", "start", `http://localhost:${port}`], { stdio: "ignore" });
    }
  });
