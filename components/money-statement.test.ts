import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MoneyStatementPeriod } from "./money-statement";

describe("MoneyStatementPeriod", () => {
  it("[component] renders MoneyChipSelect with active month pressed and search input when onChange is provided, and stays read-only when omitted", () => {
    const interactiveHtml = renderToStaticMarkup(
      createElement(MoneyStatementPeriod, {
        from: "2026-12-01",
        to: "2026-12-31",
        onChange: () => {},
      }),
    );

    assert.match(interactiveHtml, /role="group"/);
    assert.match(interactiveHtml, /aria-label="Statement month"/);
    assert.match(
      interactiveHtml,
      /<button[^>]*aria-pressed="true"[^>]*>[\s\S]*December 2026[\s\S]*<\/button>/,
    );
    assert.match(interactiveHtml, /type="search"/);
    assert.match(interactiveHtml, /aria-label="Search statement month"/);
    assert.doesNotMatch(interactiveHtml, /type="month"/);
    assert.match(interactiveHtml, /w-\[min\(24rem,100%\)\]/);

    const readOnlyHtml = renderToStaticMarkup(
      createElement(MoneyStatementPeriod, {
        from: "2026-12-01",
        to: "2026-12-15",
        label: "Results",
        scope: "Investments",
      }),
    );

    assert.match(readOnlyHtml, /2026-12-01 – 2026-12-15/);
    assert.match(readOnlyHtml, /Investments/);
    assert.doesNotMatch(readOnlyHtml, /aria-label="Statement month"/);
    assert.doesNotMatch(readOnlyHtml, /type="search"/);
    assert.doesNotMatch(readOnlyHtml, /type="month"/);
  });
});
