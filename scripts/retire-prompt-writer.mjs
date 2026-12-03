import { readFile, writeFile } from "node:fs/promises";
import { RETIRED_WORKFLOW_IDS } from "../src/constants.mjs";

const path = new URL("../catalog.json", import.meta.url);
const catalog = JSON.parse(await readFile(path, "utf8"));
const previous = catalog.entries.length;
catalog.entries = catalog.entries.filter((entry) => !RETIRED_WORKFLOW_IDS.includes(entry.id));
await writeFile(path, JSON.stringify(catalog, null, 2) + "\n");
console.log(JSON.stringify({ removed: previous - catalog.entries.length, remaining: catalog.entries.length }));
