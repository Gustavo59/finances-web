#!/usr/bin/env node
// Everything that has to be right before the code leaves this computer:
// format, lint, types and tests, at the same time. Runs before every push
// (pre-push hook) and before an app is published; by hand:
//
//   node scripts/check.mjs            skips when this same code already passed
//   node scripts/check.mjs --force    runs anyway
//
// The same file in every repo: it looks at what the repo has (go.mod,
// pyproject.toml, package.json). Tests that need a database get one of their
// own in a throwaway container, never the app's.
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(root);
// Inside a hook git sets GIT_DIR and others, which would mislead the tools' own git calls.
for (const name of Object.keys(process.env)) if (name.startsWith("GIT_")) delete process.env[name];

const quiet = {
  encoding: "utf8",
  stdio: ["ignore", "pipe", "ignore"],
  maxBuffer: 64 * 1024 * 1024,
};
const git = (...args) => execFileSync("git", args, quiet).trim();
const docker = (...args) => execFileSync("docker", args, quiet).trim();
const tracked = (...patterns) =>
  git("ls-files", ...patterns)
    .split("\n")
    .filter(Boolean);
const mentions = (text, pattern) =>
  tracked(pattern).some((file) => existsSync(file) && readFileSync(file, "utf8").includes(text));

/** What was checked: every file of the last commit but the docs and the version, which a release changes. */
function fingerprint() {
  const files = git("ls-tree", "-r", "HEAD")
    .split("\n")
    .filter((line) => !/\t(.*\.md|VERSION|package\.json|package-lock\.json)$/.test(line));
  for (const name of ["package.json", "package-lock.json"]) {
    if (!existsSync(name)) continue;
    const json = JSON.parse(git("show", `HEAD:${name}`));
    delete json.version;
    if (json.packages?.[""]) delete json.packages[""].version;
    files.push(JSON.stringify(json));
  }
  return createHash("sha256").update(files.join("\n")).digest("hex");
}

function findTasks() {
  if (existsSync("go.mod")) {
    return [
      { name: "format", cmd: ["gofmt", "-l", ...tracked("*.go")], failsOnOutput: true },
      { name: "lint", cmd: ["golangci-lint", "run", "--allow-parallel-runners", "./..."] },
      { name: "tests", cmd: ["go", "test", "./..."] },
    ];
  }
  if (existsSync("pyproject.toml")) {
    const bin = join(root, ".venv", process.platform === "win32" ? "Scripts" : "bin");
    const tool = (name) => (existsSync(bin) ? join(bin, name) : name);
    return [
      { name: "format", cmd: [tool("ruff"), "format", "--check", "."] },
      { name: "lint", cmd: [tool("ruff"), "check", "."] },
      { name: "types", cmd: [tool("pyright")] },
      {
        name: "tests",
        cmd: [tool("python"), "-m", "pytest", "-q", "-n", "6", "--dist", "worksteal"],
      },
    ];
  }
  const { scripts = {} } = JSON.parse(readFileSync("package.json", "utf8"));
  const names = { format: "format:check", lint: "lint", types: "typecheck", tests: "test" };
  return Object.entries(names)
    .filter(([, script]) => scripts[script])
    .map(([name, script]) => ({
      name,
      cmd:
        process.platform === "win32"
          ? ["cmd", "/c", `npm run --silent ${script}`]
          : ["npm", "run", "--silent", script],
    }));
}

const containers = [];
// It ends by itself after 15 minutes, in case this script is killed before removing it.
function startContainer(image, port, args = [], command = []) {
  const id = docker(
    "run",
    "-d",
    "--rm",
    "--label",
    "purpose=check",
    "-p",
    `127.0.0.1::${port}`,
    "--entrypoint",
    "timeout",
    ...args,
    image,
    "900",
    "docker-entrypoint.sh",
    ...command,
  );
  containers.push(id);
  return { id, address: docker("port", id, String(port)).split("\n")[0].trim() };
}
function stopContainers() {
  for (const id of containers.splice(0)) {
    try {
      docker("rm", "-f", id);
    } catch {
      console.error(`could not remove the container ${id.slice(0, 12)}`);
    }
  }
}

/** The databases the tests ask for, unless the environment already has them (as CI does). */
async function startDatabases() {
  const env = {};
  const tests = existsSync("go.mod")
    ? "*_test.go"
    : existsSync("pyproject.toml")
      ? "tests/*.py"
      : "*.test.ts";
  if (!process.env.TEST_DATABASE_URL && mentions("TEST_DATABASE_URL", tests)) {
    const { id, address } = startContainer(
      "postgres:16-alpine",
      5432,
      ["-e", "POSTGRES_PASSWORD=test", "--tmpfs", "/var/lib/postgresql/data"],
      ["postgres", "-c", "fsync=off", "-c", "max_connections=300", "-c", "jit=off"],
    );
    for (let tries = 0; ; tries++) {
      try {
        // By address: the server that runs only while the image sets itself up has no network.
        docker("exec", id, "pg_isready", "-h", "127.0.0.1");
        break;
      } catch (error) {
        if (tries >= 120)
          throw new Error("the test database did not start in time", { cause: error });
        await new Promise((done) => setTimeout(done, 250));
      }
    }
    env.TEST_DATABASE_URL = `postgres://postgres:test@${address}/postgres?sslmode=disable`;
  }
  if (!process.env.TEST_REDIS_URL && mentions("TEST_REDIS_URL", tests)) {
    env.TEST_REDIS_URL = `redis://${startContainer("redis:7-alpine", 6379, [], ["redis-server"]).address}/0`;
  }
  return env;
}

const seconds = (from) => `${((performance.now() - from) / 1000).toFixed(1)}s`;

function run({ name, cmd: [cmd, ...args], failsOnOutput = false }, env) {
  return new Promise((done) => {
    const from = performance.now();
    let output = "";
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      console.log(`${ok ? "ok    " : "FAILED"} ${name} (${seconds(from)})`);
      done({ name, ok, output });
    };
    const child = spawn(cmd, args, {
      env: { ...process.env, ...env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    child.stdout.on("data", (data) => (output += data));
    child.stderr.on("data", (data) => (output += data));
    child.on("error", (error) => {
      output += `${cmd}: ${error.message}`;
      finish(false);
    });
    child.on("close", (code) => finish(code === 0 && !(failsOnOutput && output.trim())));
  });
}

const started = performance.now();
const clean = git("status", "--porcelain") === "";
const key = fingerprint();
const passedFile = resolve(git("rev-parse", "--git-dir"), "check-passed");
if (
  clean &&
  !process.argv.includes("--force") &&
  existsSync(passedFile) &&
  readFileSync(passedFile, "utf8") === key
) {
  console.log("check: this code already passed.");
  process.exit(0);
}
if (!clean)
  console.log("check: there are uncommitted changes, and they are part of what is checked.");

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    stopContainers();
    process.exit(1);
  });
}

let failed;
try {
  const tasks = findTasks();
  if (!tasks.some((task) => task.name === "tests"))
    console.log("check: this repo has no tests yet.");
  const env = await startDatabases();
  failed = (await Promise.all(tasks.map((task) => run(task, env)))).filter((result) => !result.ok);
} finally {
  stopContainers();
}

for (const { name, output } of failed) {
  const lines = output.trimEnd().split(/\r?\n/);
  console.error(
    `\n--- ${name}${lines.length > 80 ? " (last 80 lines)" : ""}\n${lines.slice(-80).join("\n")}`,
  );
}
if (failed.length === 0 && clean) writeFileSync(passedFile, key);
console.log(
  `check: ${basename(root)} ${failed.length === 0 ? "passed" : "FAILED"} in ${seconds(started)}`,
);
process.exit(failed.length === 0 ? 0 : 1);
