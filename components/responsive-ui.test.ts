import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("current navigation keeps its own cue and the rail reserves 44px targets", () => {
  const rail = read("components/app-shell.tsx");
  const drawer = read("components/money-section-tabs.tsx");
  assert.match(rail, /aria-current=\{active \? "page" : undefined\}[\s\S]*size-11[\s\S]*nav-current-marker/);
  assert.match(drawer, /nav-current-marker/);
  assert.match(read("app/globals.css"), /\.nav-current-marker\[aria-current="page"\]::before/);
});

test("shared content tabs link to named panels", () => {
  const tabs = read("components/ui/tabs.tsx");
  assert.match(tabs, /role="tab"[\s\S]*aria-selected=[\s\S]*aria-controls=/);
  assert.match(tabs, /role="tabpanel"[\s\S]*aria-labelledby=/);
});

test("transaction filter modes use a native radio group", () => {
  const stream = read("components/money-transaction-stream.tsx");
  assert.match(stream, /aria-label="Stream filter mode"[\s\S]*<input\s+type="radio"[\s\S]*name=\{modeGroupName\}[\s\S]*checked=\{active\}/);
});

test("the shared heading centers wrapped titles and the Money fallback shares its layout", () => {
  const heading = read("components/page-heading.tsx");
  const money = read("components/money-section-tabs.tsx");
  assert.doesNotMatch(heading, /\btruncate\b/);
  assert.match(heading, /grid-cols-\[minmax\(0,1fr\)_minmax\(0,50%\)_minmax\(0,1fr\)\]/);
  assert.equal(heading.match(/className=\{HEADING_TITLE_GROUP\}/g)?.length, 2);
  assert.match(heading, /export function PageHeadingSkeleton/);
  assert.match(money, /<PageHeadingSkeleton/);
});
