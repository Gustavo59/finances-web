#!/usr/bin/env node
// Keeps the image of the last releases, to go back to one in seconds. The same
// file is in every repo with a container.
//
//   node scripts/images.mjs            the versions there are
//   node scripts/images.mjs keep       what release.mjs runs: names the running image after the version
//   node scripts/images.mjs rollback 1.2.0
//
// Going back changes the code only. The database keeps the newer tables, which
// an older version ignores unless one was renamed or dropped: the changelog
// says so, and the daily backup is there for that case.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const KEEP = 3;
/** Build cache nobody used for this long only takes up disk. */
const CACHE_AGE = "168h";

const docker = (...args) => execFileSync("docker", args, { encoding: "utf8" }).trim();
const config = JSON.parse(docker("compose", "config", "--format", "json"));
const services = Object.keys(config.services).filter((name) => config.services[name].build);
const imageOf = (service) => config.services[service].image ?? `${config.name}-${service}`;

const parts = (version) => version.split(".").map(Number);
const newestFirst = (a, b) =>
  parts(b)[0] - parts(a)[0] || parts(b)[1] - parts(a)[1] || parts(b)[2] - parts(a)[2];
const versionsOf = (image) =>
  docker("images", image, "--format", "{{.Tag}}")
    .split("\n")
    .flatMap((tag) => (/^v\d+\.\d+\.\d+$/.test(tag) ? [tag.slice(1)] : []))
    .sort(newestFirst);

const [command, wanted] = process.argv.slice(2);
if (command === "keep") {
  const version = existsSync("package.json")
    ? JSON.parse(readFileSync("package.json", "utf8")).version
    : readFileSync("VERSION", "utf8").trim();
  for (const image of services.map(imageOf)) {
    docker("tag", `${image}:latest`, `${image}:v${version}`);
    for (const old of versionsOf(image).slice(KEEP)) docker("rmi", `${image}:v${old}`);
    console.log(`${image}: ${versionsOf(image).join(", ")}`);
  }
  console.log(
    docker("builder", "prune", "--all", "--force", "--filter", `until=${CACHE_AGE}`)
      .split("\n")
      .at(-1),
  );
} else if (command === "rollback") {
  const missing = services.filter((s) => !versionsOf(imageOf(s)).includes(wanted));
  if (missing.length > 0) {
    console.error(
      `No image of ${wanted}. There are: ${versionsOf(imageOf(services[0])).join(", ") || "none"}`,
    );
    process.exit(1);
  }
  for (const image of services.map(imageOf))
    docker("tag", `${image}:v${wanted}`, `${image}:latest`);
  execFileSync("docker", ["compose", "up", "-d", "--no-build", "--no-deps", ...services], {
    stdio: "inherit",
  });
  console.log(`Running ${wanted}. The next deploy brings back the current code.`);
} else {
  for (const image of services.map(imageOf))
    console.log(`${image}: ${versionsOf(image).join(", ") || "none"}`);
}
