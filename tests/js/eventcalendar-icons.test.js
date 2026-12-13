// The icons of the event calendar: each view button has one, and the stylesheet draws exactly the
// custom properties the frame sets (icons.js calendarIconVars, eventcalendar.css).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ICONS, VIEW_ICON, calendarIconVars, iconUrl } from "../../modules/PowerShellUniversal.Component.EventCalendar/Components/icons.js";
import { DEFAULT_LABELS } from "../../modules/PowerShellUniversal.Component.EventCalendar/Components/labels.js";

const css = readFileSync(new URL("../../modules/PowerShellUniversal.Component.EventCalendar/Components/eventcalendar.css", import.meta.url), "utf8");

test("every view the toolbar can show has an icon, and every icon it names is drawn", () => {
    const views = Object.keys(DEFAULT_LABELS).filter((k) => /^(resourceTimeline|timeGrid|dayGrid|list)/.test(k));
    assert.deepEqual(views.filter((v) => !VIEW_ICON[v]), []);
    assert.deepEqual(Object.values(VIEW_ICON).filter((name) => !ICONS[name]), []);
    // each view button is listed in the stylesheet's rule that draws the icon
    assert.deepEqual(views.filter((v) => !css.includes(`.ec-${v}`)), []);
});

test("the stylesheet uses exactly the icon properties the frame sets", () => {
    const set = Object.keys(calendarIconVars()).sort();
    const used = [...new Set(css.match(/--udec-icon-(?!size)[a-z]+/g))].sort();
    assert.deepEqual(used, set);
});

test("an icon as a CSS image is an SVG data URL with its path", () => {
    const url = iconUrl("search");
    assert.match(url, /^url\("data:image\/svg\+xml,/);
    assert.ok(decodeURIComponent(url).includes(ICONS.search));
});

test("the icon names the panel page offers for -Actions exist", () => {
    const page = readFileSync(new URL("../../docs/eventcalendar/panel.md", import.meta.url), "utf8");
    const listed = page.match(/The names: ([^.]+)\./)[1].match(/`([a-zA-Z]+)`/g).map((n) => n.slice(1, -1));
    assert.ok(listed.length > 5);
    assert.deepEqual(listed.filter((n) => !ICONS[n]), []);
});
