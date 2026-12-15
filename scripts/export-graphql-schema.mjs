import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { tsImport } from "tsx/esm/api";

const { moneyTypeDefs } = await tsImport("../lib/graphql/money-typeDefs.ts", {
  parentURL: import.meta.url,
  tsconfig: fileURLToPath(new URL("../tsconfig.json", import.meta.url)),
});

const out = fileURLToPath(new URL("../docs/money.graphql", import.meta.url));
const sdl = moneyTypeDefs.trim().replace(/^[ \t]+$/gm, "");
writeFileSync(out, `${sdl}\n`, "utf8");
console.log("Wrote", out);
