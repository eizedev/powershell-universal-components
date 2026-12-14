// The icons of the event calendar: each view button of the toolbar has one (icons.js VIEW_ICON).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ICONS, VIEW_ICON } from "../../modules/PowerShellUniversal.Component.EventCalendar/Components/icons.js";
import { DEFAULT_LABELS } from "../../modules/PowerShellUniversal.Component.EventCalendar/Components/labels.js";

test("every view the toolbar can show has an icon, and every icon it names exists", () => {
    const views = Object.keys(DEFAULT_LABELS).filter((k) => /^(resourceTimeline|timeGrid|dayGrid|list)/.test(k));
    assert.deepEqual(views.filter((v) => !VIEW_ICON[v]), []);
    assert.deepEqual(Object.values(VIEW_ICON).filter((name) => !ICONS[name]), []);
});

test("the icon names the panel page offers for -Actions exist", () => {
    const page = readFileSync(new URL("../../docs/eventcalendar/panel.md", import.meta.url), "utf8");
    const listed = page.match(/The icon names are ([^.]+)\./)[1].match(/`([a-zA-Z]+)`/g).map((n) => n.slice(1, -1));
    assert.ok(listed.length > 5);
    assert.deepEqual(listed.filter((n) => !ICONS[n]), []);
});
