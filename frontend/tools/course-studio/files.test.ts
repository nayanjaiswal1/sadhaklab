import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { hashText, knowledgeCheckAnswers, resolveInside, saveFile, splitFrontmatter } from "./files";

let dir: string;
let root: string;

beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "course-studio-"));
  root = path.join(dir, "bundles");
  await fs.mkdir(root);
  await fs.writeFile(path.join(root, "a.md"), "one");
  await fs.mkdir(path.join(dir, "bundles-private"));
  await fs.writeFile(path.join(dir, "bundles-private", "secret.md"), "secret");
});

afterEach(() => fs.rm(dir, { recursive: true, force: true }));

describe("course studio files", () => {
  it("refuses paths outside the content folder", async () => {
    await expect(resolveInside(root, "../bundles-private/secret.md")).rejects.toMatchObject({ status: 403 });
    await expect(resolveInside(root, path.join(dir, "bundles-private", "secret.md"))).rejects.toMatchObject({ status: 403 });
  });

  it("never overwrites a file that changed on disk", async () => {
    const opened = hashText("one");
    await fs.writeFile(path.join(root, "a.md"), "edited by Claude");
    await expect(saveFile(root, "a.md", "mine", opened)).rejects.toMatchObject({ status: 409 });
    expect(await fs.readFile(path.join(root, "a.md"), "utf8")).toBe("edited by Claude");
  });

  it("saves when the file is unchanged", async () => {
    expect(await saveFile(root, "a.md", "two", hashText("one"))).toBe(hashText("two"));
    expect(await fs.readFile(path.join(root, "a.md"), "utf8")).toBe("two");
  });

  it("splits frontmatter and reads answers with either line ending", () => {
    const text = '---\ntitle: T\n---\n\nBody\n\n```knowledge-check\n{"questions":[{"id":"q1","correct":"b"}]}\n```\n';
    for (const source of [text, text.replaceAll("\n", "\r\n")]) {
      const { frontmatter, body } = splitFrontmatter(source);
      expect(frontmatter).toBe("title: T");
      expect(knowledgeCheckAnswers(body)).toEqual({ q1: "b" });
    }
  });
});
