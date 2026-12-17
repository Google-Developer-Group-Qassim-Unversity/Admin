import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

/**
 * A Server Component that imports a value (an array, a function, a constant)
 * from a "use client" module gets a client reference instead of the value, and
 * crashes when it uses it. That took down the Events page in production
 * (`LIFECYCLE_VIEWS.find is not a function`). Server files may import only
 * components (PascalCase) and types from client modules.
 */

const ROOT = new URL("..", import.meta.url).pathname;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

const isClient = (path: string) => /^\s*["']use client["']/.test(readFileSync(path, "utf8"));

function resolve(spec: string): string | null {
  const base = join(ROOT, spec.slice(2));
  for (const ext of [".tsx", ".ts", "/index.tsx", "/index.ts"]) {
    if (existsSync(base + ext)) return base + ext;
  }
  return null;
}

test("server pages and layouts import only components and types from client modules", () => {
  const serverFiles = files(join(ROOT, "app")).filter(
    (f) => /\/(page|layout)\.tsx$/.test(f) && !isClient(f),
  );
  assert.ok(serverFiles.length > 0);

  const offenders: string[] = [];
  for (const file of serverFiles) {
    const source = readFileSync(file, "utf8");
    for (const [, typeOnly, names, spec] of source.matchAll(/import (type )?\{([^}]*)\} from "(@\/[^"]+)"/g)) {
      if (typeOnly) continue;
      const target = resolve(spec);
      if (!target || !isClient(target)) continue;
      for (const raw of names.split(",")) {
        const name = raw.trim();
        if (!name || name.startsWith("type ")) continue;
        const local = name.split(/\s+as\s+/)[0];
        if (!/^[A-Z][a-z]/.test(local)) offenders.push(`${file.slice(ROOT.length)}: ${local} from ${spec}`);
      }
    }
  }
  assert.deepEqual(offenders, []);
});
