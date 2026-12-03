import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { answerKey, answerKeyHash, selectApps } from "@oluso/testbed";

export type TestLock = { answerKeyHash: string; codeHash: string; lockedAt: string; entries: number };

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}

export function codeHash(root: string): string {
  const dirs = ["packages/scanner/src", "packages/scope-guard/src", "packages/catalogue/src", "packages/catalogue/data"];
  const hash = createHash("sha256");
  for (const file of dirs.flatMap((dir) => files(join(root, dir))).sort()) {
    hash.update(relative(root, file)).update("\0").update(readFileSync(file)).update("\0");
  }
  return hash.digest("hex");
}

export function createLock(root: string): TestLock {
  const key = answerKey(selectApps(["test"]));
  return { answerKeyHash: answerKeyHash(key), codeHash: codeHash(root), lockedAt: new Date().toISOString(), entries: key.length };
}

export function verifyLock(root: string, lock: TestLock): string[] {
  const current = createLock(root);
  const problems: string[] = [];
  if (current.answerKeyHash !== lock.answerKeyHash) problems.push("The test answer key has changed since it was locked.");
  if (current.codeHash !== lock.codeHash) problems.push("The scanner code or catalogue has changed since the test key was locked.");
  return problems;
}
