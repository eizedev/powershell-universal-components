// The upgrade guard of the EventCalendar module: everything the module takes from @event-calendar/core
// (exports, options, callbacks, methods, theme keys, views, the --ec-* properties of its stylesheet) still exists in the installed version. A
// Dependabot pull request that bumps the package fails here with the names that are gone, instead of
// shipping a calendar that silently ignores an option. Needs the module's packages: skipped where they
// are not installed, run without skips by the build job in ci.yml. The DOM side (the classes the theme
// option adds, EventCalendar's own size variables) is checked in tests/browser/site-eventcalendar.spec.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { calendarOptions, VIEWS } from "../../modules/PowerShellUniversal.Component.EventCalendar/Components/options.js";
import { createCallbacks } from "../../modules/PowerShellUniversal.Component.EventCalendar/Components/handlers.js";
import { THEME_HOOKS } from "../../modules/PowerShellUniversal.Component.EventCalendar/Components/theme.js";

const core = new URL("../../modules/PowerShellUniversal.Component.EventCalendar/node_modules/@event-calendar/core/", import.meta.url);
const skip = existsSync(new URL("README.md", core)) ? false : "the EventCalendar module's packages are not installed";

// the calendar methods the module calls (useNavigation.js, useCommands.js, handlers.js, EventCalendar.jsx)
const METHODS = ["getView", "getOption", "setOption", "prev", "next", "gotoDate", "getEventById", "getEvents", "refetchEvents", "removeEventById", "unselect"];
// set by useCalendar.js at creation, besides calendarOptions
const CREATION = ["slotWidth", "theme", "views"];

const readme = () => readFileSync(new URL("README.md", core), "utf8");
const headings = (text) => new Set([...text.matchAll(/^### (\w+)/gm)].map((m) => m[1]));
const missing = (names, known) => names.filter((n) => !known.has(n));

test("EventCalendar exports the functions and plugins the module imports", { skip }, async () => {
    const ec = await import(new URL("dist/index.js", core));
    const gone = ["createCalendar", "destroyCalendar", "ResourceTimeline", "TimeGrid", "DayGrid", "List", "Interaction"].filter((n) => !ec[n]);
    assert.deepEqual(gone, [], `@event-calendar/core no longer exports: ${gone.join(", ")} (useCalendar.js)`);
});

test("every option and callback the module sets is documented in the installed EventCalendar", { skip }, () => {
    const all = { view: "dayGridMonth", locale: "de", timeZone: "UTC", date: "2026-12-14", scrollTime: "06:00", slotDuration: 60, onChange: () => {}, onCreate: () => {} };
    const latest = { current: { props: {} } };
    const keys = new Set([
        ...Object.keys(calendarOptions(all, {}, [])),
        ...CREATION,
        ...Object.keys(createCallbacks(latest, { loadEvents: false, events: [] })),
        ...Object.keys(createCallbacks(latest, { loadEvents: true, events: [] }))
    ]);
    const gone = missing([...keys], headings(readme()));
    assert.deepEqual(gone, [], `options or callbacks no longer documented in EventCalendar's README: ${gone.join(", ")}`);
});

test("every calendar method the module calls is documented in the installed EventCalendar", { skip }, () => {
    const gone = missing(METHODS, headings(readme()));
    assert.deepEqual(gone, [], `methods no longer documented in EventCalendar's README: ${gone.join(", ")}`);
});

test("every theme key the module extends and every view it offers is in the installed EventCalendar", { skip }, () => {
    const text = readme();
    const themeDefault = /^### theme\n[\s\S]*?`\{([^`]*)\}`/m.exec(text);
    assert.ok(themeDefault, "EventCalendar's README no longer lists the theme option's default classes");
    const keys = new Set([...themeDefault[1].matchAll(/(\w+): '/g)].map((m) => m[1]));
    const goneKeys = missing(Object.keys(THEME_HOOKS), keys);
    assert.deepEqual(goneKeys, [], `theme keys no longer in EventCalendar (theme.js THEME_HOOKS): ${goneKeys.join(", ")}`);
    const goneViews = VIEWS.filter((v) => !text.includes(`- \`'${v}'\``));
    assert.deepEqual(goneViews, [], `views no longer in EventCalendar (theme.js VIEW_KINDS): ${goneViews.join(", ")}`);
});

// set inline by EventCalendar on its main element, not in its stylesheet's documented list; the site
// test checks them in the page (tests/browser/site-eventcalendar.spec.mjs)
const INLINE_SIZES = ["--ec-header-height", "--ec-sidebar-width"];

test("every --ec-* property the module's stylesheet sets or reads is one EventCalendar's stylesheet uses", { skip }, () => {
    const own = readFileSync(new URL("../../modules/PowerShellUniversal.Component.EventCalendar/Components/eventcalendar.css", import.meta.url), "utf8");
    const theirs = readFileSync(new URL("dist/index.css", core), "utf8");
    const used = [...new Set([...own.matchAll(/--ec-[a-z0-9-]+/g)].map((m) => m[0]))].filter((name) => !INLINE_SIZES.includes(name));
    assert.ok(used.length > 10, "the module's stylesheet sets EventCalendar's properties");
    const gone = used.filter((name) => !new RegExp(`${name}(?![a-z0-9-])`).test(theirs));
    assert.deepEqual(gone, [], `@event-calendar/core's stylesheet no longer uses: ${gone.join(", ")} (eventcalendar.css)`);
});
