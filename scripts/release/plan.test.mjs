// Tests for scripts/release/plan.sh (which release the Deploy workflow deploys). Run: node --test scripts/release/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const script = resolve("scripts/release/plan.sh");

function repo() {
  const dir = mkdtempSync(join(tmpdir(), "plan-"));
  const git = (...a) => execFileSync("git", a, { cwd: dir, stdio: "pipe" }).toString().trim();
  git("init", "-q", "-b", "main");
  git("config", "user.email", "t@example.com");
  git("config", "user.name", "t");
  const commit = (file, text) => {
    mkdirSync(join(dir, file, ".."), { recursive: true });
    writeFileSync(join(dir, file), text);
    git("add", "-A");
    git("commit", "-q", "-m", file);
  };
  return { dir, git, commit };
}

function plan(dir, env) {
  const out = join(dir, ".out");
  writeFileSync(out, "");
  let error = null;
  let log = "";
  try {
    log = execFileSync("bash", [script], { cwd: dir, stdio: "pipe", env: { PATH: process.env.PATH, GITHUB_OUTPUT: out, DRY_RUN: "1", ...env } }).toString();
  } catch (e) {
    error = e.stdout.toString() + e.stderr.toString();
  }
  const tag = /tag=(.*)/.exec(readFileSync(out, "utf8"))?.[1];
  rmSync(dir, { recursive: true, force: true });
  return { tag, log, error };
}

test("a published release deploys its tag", () => {
  const { dir, commit } = repo();
  commit("a.txt", "1");
  assert.equal(plan(dir, { EVENT: "release", RELEASE_TAG: "v1.2.0", PRERELEASE: "false" }).tag, "v1.2.0");
});

test("a pre-release is not deployed", () => {
  const { dir, commit } = repo();
  commit("a.txt", "1");
  assert.equal(plan(dir, { EVENT: "release", RELEASE_TAG: "v1.2.0-rc1", PRERELEASE: "true" }).tag, "");
});

test("a manual run deploys an existing tag, trimmed, and refuses an unknown one", () => {
  const r = repo();
  r.commit("a.txt", "1");
  r.git("tag", "v1.0.0");
  assert.equal(plan(r.dir, { EVENT: "workflow_dispatch", INPUT_TAG: " v1.0.0 " }).tag, "v1.0.0");
  const s = repo();
  s.commit("a.txt", "1");
  const res = plan(s.dir, { EVENT: "workflow_dispatch", INPUT_TAG: "v9.9.9" });
  assert.match(res.error, /does not exist/);
  assert.equal(res.tag, undefined);
});

test("a data change before the first release deploys nothing", () => {
  const { dir, commit } = repo();
  commit("src/a.ts", "1");
  commit("data/x.json", "1");
  assert.equal(plan(dir, { EVENT: "push" }).tag, "");
});

test("data-only changes since the latest release cut the next patch", () => {
  const { dir, git, commit } = repo();
  commit("src/a.ts", "1");
  git("tag", "v1.0.0");
  commit("data/x.json", "1");
  git("tag", "v1.0.1");
  git("tag", "v1.0.10-not-semver");
  commit("data/x.json", "2");
  commit("data/refresh-status.json", "2");
  const r = plan(dir, { EVENT: "push" });
  assert.equal(r.tag, "v1.0.2");
  assert.match(r.log, /data-only since v1\.0\.1/);
});

test("patch numbers compare as numbers (v1.0.10 is newer than v1.0.9)", () => {
  const { dir, git, commit } = repo();
  commit("src/a.ts", "1");
  git("tag", "v1.0.9");
  commit("data/x.json", "1");
  git("tag", "v1.0.10");
  commit("data/x.json", "2");
  assert.equal(plan(dir, { EVENT: "push" }).tag, "v1.0.11");
});

test("unreleased code on main holds the data back for the next release", () => {
  const { dir, git, commit } = repo();
  commit("src/a.ts", "1");
  git("tag", "v1.0.0");
  commit("src/a.ts", "2");
  commit("data/x.json", "1");
  const r = plan(dir, { EVENT: "push" });
  assert.equal(r.tag, "");
  assert.match(r.log, /src\/a\.ts/);
});

test("main already released deploys nothing", () => {
  const { dir, git, commit } = repo();
  commit("data/x.json", "1");
  git("tag", "v1.0.0");
  assert.equal(plan(dir, { EVENT: "push" }).tag, "");
});
