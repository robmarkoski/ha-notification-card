import { readFileSync, readdirSync } from "node:fs";
import { expect, it } from "vitest";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const pkg = JSON.parse(read("package.json"));
const manifest = JSON.parse(read("hacs.json"));

it("ships one standalone HACS dashboard module", () => {
  expect(manifest).toMatchObject({
    name: "Notification Card",
    filename: pkg.name + ".js",
    render_readme: true,
  });
  expect(pkg.main).toBe("dist/" + manifest.filename);
  expect(readdirSync(new URL("../dist/", import.meta.url))).toEqual([manifest.filename]);
  const bundle = read(pkg.main);
  expect(bundle).toContain('customElements.define("notification-card",');
  expect(bundle).toContain("BSD 3-Clause License");
  expect(bundle).not.toContain("sourceMappingURL=");
});

it("keeps lockfile, version banner, changelog and distribution in sync", () => {
  const lock = JSON.parse(read("package-lock.json"));
  expect(lock.version).toBe(pkg.version);
  expect(lock.packages[""].version).toBe(pkg.version);
  expect(read("src/ha-notification-card.js")).toContain(`const CARD_VERSION = "${pkg.version}"`);
  expect(read(pkg.main)).toContain(pkg.version);
  expect(read("CHANGELOG.md")).toContain("## v" + pkg.version);
});

it("includes the documented preview and no household screenshots", () => {
  expect(readdirSync(new URL("../docs/images/", import.meta.url))).toEqual(["demo.png"]);
  expect(read("README.md")).toContain("docs/images/demo.png");
});
