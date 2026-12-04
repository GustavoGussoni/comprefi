import { createRequire } from "node:module";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

// O esbuild transitivo antigo da raiz não suporta o runtime JSX atual.
const { build } = createRequire(import.meta.resolve("vite/package.json"))("esbuild");
const directory = dirname(fileURLToPath(import.meta.url));
const root = resolve(directory, "../../..");
const temp = await mkdtemp(join(tmpdir(), "catalog-availability-"));
const testDependencies = {
  name: "catalog-test-dependencies",
  setup(builder) {
    builder.onLoad({ filter: /\/hooks\/useCatalogPrices\.ts$/ }, () => ({
      contents: "export function useCatalogPrices() { return globalThis.__catalogAvailabilityState; }",
      loader: "js",
    }));
    // Estes componentes não participam da disponibilidade de produtos agrupados.
    builder.onLoad({ filter: /\/(?:SEOHead|UsedStockCatalog)\.tsx$/ }, () => ({
      contents: "export default function OutsideScope() { return null; }",
      loader: "js",
    }));
    builder.onLoad({ filter: /\.(?:webp|png|jpe?g|svg)$/ }, ({ path }) => ({
      contents: `export default ${JSON.stringify(path)}`,
      loader: "js",
    }));
  },
};

try {
  const output = join(temp, "catalog-availability.test.cjs");
  await build({
    entryPoints: [join(directory, "catalog-availability.test.ts")],
    absWorkingDir: root,
    bundle: true,
    platform: "node",
    format: "cjs",
    jsx: "automatic",
    outfile: output,
    plugins: [testDependencies],
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const result = spawnSync(process.execPath, ["--test", output], { cwd: root, stdio: "inherit" });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  await rm(temp, { recursive: true, force: true });
}
