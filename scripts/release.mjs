#!/usr/bin/env node
// Cuts a release from CHANGELOG.md's own [Unreleased] section — run this
// right after confirming a deploy is healthy (see the deploy skill's own
// "Release" step), never before or instead of it: the point is to tag
// what's actually running, not what merely built. Works the same way in
// every repo regardless of stack (Node/npm or Go/Python) — see the
// version-source branch below for the one place that differs.
//
// What it does, in order:
//   1. Reads CHANGELOG.md's [Unreleased] section. If it has no real bullet
//      content, prints a message and exits cleanly — nothing to release.
//   2. Picks a semver bump from which Keep a Changelog subsections are
//      present: any "BREAKING CHANGE" text anywhere in the section -> major;
//      an Added/Changed/Deprecated/Removed header (with content) -> minor;
//      otherwise (Fixed/Security only) -> patch. Mirrors how Conventional
//      Commits maps feat/fix/breaking to minor/patch/major, just read off
//      the changelog's own headers instead of re-mining git log.
//   3. Bumps the version: `npm version` (also keeps package-lock.json's own
//      root version in sync — hand-editing package.json alone leaves that
//      out of sync, which `npm ci` in CI can reject) in an npm repo, or a
//      plain VERSION file in a Go/Python repo (no package.json there at all).
//   4. Rewrites CHANGELOG.md: the old [Unreleased] content becomes
//      "## [x.y.z] - YYYY-MM-DD", with a fresh empty [Unreleased] above it.
//   5. Commits (`chore(release): vX.Y.Z`), tags (`vX.Y.Z`), and pushes both
//      — matches this repo's own standing convention (commit+push
//      proactively, no asking) rather than leaving a half-done release.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

const CHANGELOG_PATH = "CHANGELOG.md";

function run(cmd) {
  execSync(cmd, { stdio: "inherit" });
}

const changelog = readFileSync(CHANGELOG_PATH, "utf8");
const match = changelog.match(/## \[Unreleased\]\n([\s\S]*?)(?=\n## \[|$)/);
if (!match) {
  console.error(`No "## [Unreleased]" heading found in ${CHANGELOG_PATH} — nothing to do.`);
  process.exit(1);
}
const unreleasedBody = match[1];

if (!/^- /m.test(unreleasedBody)) {
  console.log("Nothing under [Unreleased] — no release cut.");
  process.exit(0);
}

const bump = /BREAKING CHANGE/.test(unreleasedBody)
  ? "major"
  : /^### (Added|Changed|Deprecated|Removed)\b/m.test(unreleasedBody)
    ? "minor"
    : "patch";

const hasPkg = existsSync("package.json");
const currentVersion = hasPkg
  ? JSON.parse(readFileSync("package.json", "utf8")).version
  : existsSync("VERSION")
    ? readFileSync("VERSION", "utf8").trim()
    : "0.1.0";

const parts = currentVersion.split(".").map(Number);
let [major, minor, patch] = parts;
if (bump === "major") {
  major += 1;
  minor = 0;
  patch = 0;
} else if (bump === "minor") {
  minor += 1;
  patch = 0;
} else {
  patch += 1;
}
const nextVersion = `${major}.${minor}.${patch}`;

const today = new Date().toISOString().slice(0, 10);
const newChangelog = changelog.replace(
  "## [Unreleased]",
  `## [Unreleased]\n\n## [${nextVersion}] - ${today}`,
);
writeFileSync(CHANGELOG_PATH, newChangelog);

const filesToAdd = ["CHANGELOG.md"];
if (hasPkg) {
  run(`npm version ${nextVersion} --no-git-tag-version --allow-same-version`);
  filesToAdd.push("package.json", "package-lock.json");
} else {
  writeFileSync("VERSION", `${nextVersion}\n`);
  filesToAdd.push("VERSION");
}

run(`git add ${filesToAdd.join(" ")}`);
run(`git commit -m "chore(release): v${nextVersion}"`);
run(`git tag v${nextVersion}`);
run("git push");
run(`git push origin v${nextVersion}`);

console.log(`Released v${nextVersion} (${bump} bump).`);

// The image of this release stays for a rollback (see images.mjs).
run("node scripts/images.mjs keep");
