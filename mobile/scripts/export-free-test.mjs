// Copies ONLY the free test out of the website's question bank into the app.
// Paid tests must never be bundled: anything in the app can be unpacked.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mockTestsData } from "../../src/lib/mock-tests-data.ts";

const free = mockTestsData.find((t) => t.id === 1);
if (!free) throw new Error("Free test (id 1) not found");

const outDir = new URL("../src/data/", import.meta.url);
mkdirSync(outDir, { recursive: true });
writeFileSync(new URL("free-test.json", outDir), JSON.stringify(free));
console.log(`Exported Mock Test ${free.id}: ${free.questions.length} questions`);

// The website's logo file cuts off the bottom of the crest; widen its viewBox.
const logo = readFileSync(new URL("../../public/Logo/lifeinukmocks-logo-dark.svg", import.meta.url), "utf8");
const fixed = logo.replace('viewBox="0 0 3940 718"', 'viewBox="0 78 3940 730"');
if (fixed === logo) throw new Error("Logo viewBox changed - update the crop");
writeFileSync(new URL("logo.svg", outDir), fixed);
