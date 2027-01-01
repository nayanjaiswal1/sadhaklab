import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";

export class StudioError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function hashText(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

export async function resolveInside(root: string, relative: string): Promise<string> {
  let base: string;
  let target: string;
  try {
    base = await fs.realpath(root);
    target = await fs.realpath(path.resolve(base, relative));
  } catch {
    throw new StudioError(404, `File not found: ${relative}`);
  }
  if (!target.startsWith(base + path.sep)) throw new StudioError(403, "Path is outside the content folder");
  if (!(await fs.stat(target)).isFile()) throw new StudioError(404, `Not a file: ${relative}`);
  return target;
}

export async function saveFile(root: string, relative: string, text: string, baseHash: string): Promise<string> {
  const target = await resolveInside(root, relative);
  if (hashText(await fs.readFile(target, "utf8")) !== baseHash) {
    throw new StudioError(409, "This file changed on disk since you opened it");
  }
  await fs.writeFile(target, text, "utf8");
  return hashText(text);
}

export function splitFrontmatter(text: string): { frontmatter: string; body: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
  return match ? { frontmatter: match[1], body: text.slice(match[0].length) } : { frontmatter: "", body: text };
}

export function knowledgeCheckAnswers(body: string): Record<string, string> {
  const answers: Record<string, string> = {};
  for (const match of body.matchAll(/^```knowledge-check[^\n]*\n([\s\S]*?)^```/gm)) {
    const { questions } = JSON.parse(match[1]) as { questions: { id: string; correct?: string }[] };
    for (const question of questions) if (question.correct) answers[question.id] = question.correct;
  }
  return answers;
}
