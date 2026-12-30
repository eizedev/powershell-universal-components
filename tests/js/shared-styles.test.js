// The event calendar and the Gantt chart draw the parts of shared/js (toolbar, menu, detail panel) with a
// stylesheet each. A rule both have for the same element says the same, so a fix in one reaches the other.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/** The rules of a module's stylesheet by selector, with its class prefix and token names made neutral. */
function rules(module, css, prefix, token) {
    const text = readFileSync(new URL(`../../modules/PowerShellUniversal.Component.${module}/Components/${css}`, import.meta.url), "utf8")
        .replace(/\/\*.*?\*\//gs, "").replaceAll(prefix, "x").replaceAll(`-${token}-`, "-module-");
    const found = new Map();
    for (const [, selector, body] of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        const key = selector.trim().replace(/\s+/g, " ");
        found.set(key, [...(found.get(key) ?? []), ...body.split(";").map((part) => part.trim()).filter(Boolean)].sort());
    }
    return found;
}

// what differs on purpose: the tokens, a divider between calendar and panel, a search field of its own in a narrow
// calendar, the status line over the calendar and under the chart, and everything that moves
const OWN = [".x", ":root[data-theme=\"dark\"] .x", ".x *, .x *::before, .x *::after", ".x .x-body", ".x .x-main", ".x .x-search", ".x .x-status"];

test("the calendar and the Gantt chart draw their shared parts alike", () => {
    const calendar = rules("EventCalendar", "eventcalendar.css", "udec", "calendar");
    const gantt = rules("Gantt", "gantt.css", "udgt", "gantt");
    // one token has another name in the calendar
    const alike = (body) => body?.map((part) => part.replaceAll("--x-event-tint", "--x-tint"));
    const both = [...gantt.keys()].filter((selector) => calendar.has(selector) && !OWN.includes(selector));
    assert.ok(both.length > 80, `only ${both.length} rules in common: a class or a selector changed in one of them`);
    for (const selector of both) assert.deepEqual(gantt.get(selector), alike(calendar.get(selector)), selector);
});
