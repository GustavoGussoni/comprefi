import { build } from "esbuild";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const temp = await mkdtemp(join(tmpdir(), "watch-selection-"));
const imagePlugin = {
  name: "asset-paths",
  setup(builder) {
    builder.onLoad({ filter: /\.(webp|png|jpe?g|svg)$/ }, (args) => ({
      contents: `export default ${JSON.stringify(args.path)}`, loader: "js",
    }));
  },
};

try {
  const output = join(temp, "watch-selection.test.cjs");
  await build({
    entryPoints: [fileURLToPath(new URL("./watch-selection.test.ts", import.meta.url))],
    bundle: true,
    platform: "node",
    format: "cjs",
    outfile: output,
    plugins: [imagePlugin],
  });
  const result = spawnSync(process.execPath, ["--test", output], { stdio: "inherit" });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  await rm(temp, { recursive: true, force: true });
}
