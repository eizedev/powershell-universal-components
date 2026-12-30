// Tests for the EventCalendar module's browser code that runs without a page. Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { safeUrl } from "../../shared/js/address.js";
import { blockSummary, blockText, normalizeBlocks } from "../../shared/js/blockData.js";
import { currentRows, eventPayload, overlaps, passes, toCalendarEvents, toCalendarResources, wallClock } from "../../modules/PowerShellUniversal.Component.EventCalendar/Components/events.js";
import { typeList, typeOf, typeStyle } from "../../shared/js/typeList.js";
import { calendarOptions, changedKeys, duration, viewList } from "../../modules/PowerShellUniversal.Component.EventCalendar/Components/options.js";
import { dateProperty, escapeText, fold, toIcs } from "../../modules/PowerShellUniversal.Component.EventCalendar/Components/ics.js";
import { exportFile, exportRows } from "../../modules/PowerShellUniversal.Component.EventCalendar/Components/exportEvents.js";
import { callEndpoint, isFailure, parseAnswer, rowsOf } from "../../shared/js/endpointAnswer.js";
import { eventContent, eventTip } from "../../modules/PowerShellUniversal.Component.EventCalendar/Components/content.js";
import { isSpacer, spacersFor } from "../../modules/PowerShellUniversal.Component.EventCalendar/Components/spacers.js";
import { createHandlers } from "../../modules/PowerShellUniversal.Component.EventCalendar/Components/handlers.js";
import { labelsOf } from "../../modules/PowerShellUniversal.Component.EventCalendar/Components/labels.js";
import { navChanged, navState, todayIn } from "../../modules/PowerShellUniversal.Component.EventCalendar/Components/navigation.js";

test("safeUrl lets app paths, http(s) and mailto through and refuses the rest", () => {
    assert.equal(safeUrl("/ops/assets/SRV1"), "/ops/assets/SRV1");
    assert.equal(safeUrl(" https://example.com/x "), "https://example.com/x");
    assert.equal(safeUrl("mailto:ops@example.com"), "mailto:ops@example.com");
    for (const bad of ["javascript:alert(1)", "javascript:alert(1)//http://x", "data:text/html,mailto:a", "JAVASCRIPT:alert(1)", "data:text/html,x", "//evil.example", "/\\evil.example", "/\t/evil.example", "/\n/evil.example", "https://ok.example/\r\nx", "/a\u007fb", "ops/x", "", null, 42]) {
        assert.equal(safeUrl(bad), null, String(bad));
    }
});

test("normalizeBlocks keeps data of known kinds only and drops unsafe links", () => {
    const blocks = normalizeBlocks([
        { label: "Owner", kind: "text", value: "Team <b>Windows</b>" },
        { label: "Steps", kind: "list", items: ["Snapshot", 2, null] },
        { label: "Links", kind: "links", items: [{ text: "ok", url: "/a" }, { text: "bad", url: "javascript:x" }, { text: "act", action: "machine:a" }] },
        { label: "VMs", kind: "table", columns: ["Name"], rows: [["vm1"], "not a row"] },
        { label: "Runs", kind: "history", runs: [{ value: 5, state: "slow" }, { value: -1 }, { value: "x" }, { value: 3, state: "weird" }], planned: 4, unit: "min" },
        { label: "Html", kind: "html", value: "<script>" },
        { label: "Empty", kind: "list", items: [] }
    ]);
    assert.deepEqual(blocks.map((b) => b.kind), ["text", "list", "links", "table", "history"]);
    assert.equal(blocks[0].value, "Team <b>Windows</b>", "markup stays text; React writes it as text");
    assert.deepEqual(blocks[2].items, [{ text: "ok", url: "/a" }, { text: "bad" }, { text: "act", action: "machine:a" }]);
    assert.deepEqual(blocks[4].runs.map((r) => [r.value, r.state]), [[5, "slow"], [3, "ok"]]);
    assert.deepEqual(normalizeBlocks(null), []);
});

test("blockText is every text for the search; blockSummary labels them for an export", () => {
    const blocks = normalizeBlocks([
        { label: "Owner", kind: "text", value: "Team Windows" },
        { label: "Machines", kind: "links", items: [{ text: "web01", url: "/m/web01" }, { text: "web02", url: "/m/web02" }] },
        { label: "VMs", kind: "table", columns: ["Name", "GB"], rows: [["vm1", "40"], ["vm2", "120"]] }
    ]);
    assert.match(blockText(blocks), /Team Windows.*web01.*web02.*vm2/);
    assert.equal(blockSummary(blocks), "Owner: Team Windows; Machines: web01, web02; VMs: vm1 40, vm2 120");
});

test("typeList: declared types first, then the events' types, slots 1-12 and again", () => {
    const declared = [{ name: "patch", label: "Patch window" }, { name: "backup" }];
    const events = [{ type: "Backup" }, { type: "vacation" }, { type: "" }, {}];
    const types = typeList(declared, events);
    assert.deepEqual(types.map((t) => [t.name, t.label, t.slot]), [["patch", "Patch window", 1], ["backup", "backup", 2], ["vacation", "vacation", 3]]);
    assert.equal(typeOf(types, "PATCH").slot, 1);
    const many = typeList(Array.from({ length: 13 }, (_, i) => ({ name: `t${i}` })), []);
    assert.equal(many[12].slot, 1);
});

test("-ColorMap: a type keeps its slot and gets a colour of its own for both modes, whatever its case; others none", () => {
    const map = [{ name: "BACKUP", light: "#1771be", dark: "#71b7ff" }, { name: "patch", light: "red; background: url(x)", dark: "red" }];
    const types = typeList([{ name: "patch" }, { name: "backup" }], [{ type: "vacation" }], map);
    assert.deepEqual(types.map((t) => [t.name, t.slot, t.color]), [["patch", 1, undefined], ["backup", 2, "light-dark(#1771be, #71b7ff)"], ["vacation", 3, undefined]]);
    assert.deepEqual(typeStyle("udec", types[1]), { "--udec-type": "light-dark(#1771be, #71b7ff)" });
    assert.equal(typeStyle("udec", types[0]), undefined);
    const [backup, patch] = toCalendarEvents([{ id: 1, start: "2026-12-14", type: "Backup" }, { id: 2, start: "2026-12-14", type: "patch" }], types);
    assert.deepEqual(backup.styles, ["--udec-type: light-dark(#1771be, #71b7ff)"]);
    assert.equal(patch.styles, undefined);
});

test("toCalendarEvents: classes per type slot, rows without id or start left out, search text in lower case", () => {
    const types = typeList([{ name: "patch", label: "Patch window" }], []);
    const events = toCalendarEvents([
        { id: 1, title: "Patch Ring 0", start: "2026-12-08T22:00:00", end: "2026-12-09T01:00:00", resourceIds: "r0", type: "PATCH", subtitle: "2 machines", details: [{ label: "Owner", kind: "text", value: "Team Windows" }] },
        { id: 2, title: "no start" },
        { title: "no id", start: "2026-12-08" },
        { id: 3, title: "Holiday", start: "2026-12-24", allDay: true, type: "other" }
    ], types);
    assert.deepEqual(events.map((e) => e.id), ["1", "3"]);
    assert.deepEqual(events[0].classNames, ["udec-event", "udec-type-1"]);
    assert.deepEqual(events[0].resourceIds, ["r0"]);
    assert.match(events[0].extendedProps.search, /patch ring 0 2 machines patch window owner team windows/);
    assert.deepEqual(events[1].classNames, ["udec-event", "udec-type-0"]);
    assert.equal(events[1].allDay, true);
    assert.deepEqual(toCalendarEvents("not a list", types), []);
});

test("toCalendarResources groups rows under one parent per group, in first-seen order", () => {
    const resources = toCalendarResources([
        { id: "r0", title: "Ring 0", group: "Patching" },
        { id: "bk", group: "Backup" },
        { id: "r1", title: "Ring 1", group: "Patching" },
        { id: "solo", title: "Solo" },
        { title: "no id" }
    ]);
    assert.deepEqual(resources.map((r) => r.id), ["udec-group:Patching", "udec-group:Backup", "solo"]);
    assert.deepEqual(resources[0].children.map((r) => r.id), ["r0", "r1"]);
    assert.equal(resources[1].children[0].title, "bk", "the id is the title when none is given");
});

test("passes applies the search and the hidden types", () => {
    const event = { extendedProps: { type: "Patch", search: "patch ring 0 team windows" } };
    assert.equal(passes(event, "", new Set()), true);
    assert.equal(passes(event, "windows", new Set()), true);
    assert.equal(passes(event, "linux", new Set()), false);
    assert.equal(passes(event, "", new Set(["patch"])), false);
});

test("wallClock writes a callback Date as the calendar's wall-clock time; eventPayload is plain data", () => {
    const start = new Date(2026, 11, 8, 22, 5, 0);
    assert.equal(wallClock(start), "2026-12-08T22:05:00");
    assert.equal(wallClock(null), null);
    const payload = eventPayload({ id: "1", title: "T", start, end: null, allDay: false, resourceIds: ["r0"], extendedProps: { type: "patch", details: [{ big: true }] } });
    assert.deepEqual(payload, { id: "1", title: "T", start: "2026-12-08T22:05:00", end: null, allDay: false, resourceIds: ["r0"], type: "patch" });
    assert.equal(eventPayload(null), null);
});

test("overlaps: an event without an end counts at its start", () => {
    const from = new Date(2026, 11, 7);
    const to = new Date(2026, 11, 14);
    assert.equal(overlaps({ start: new Date(2026, 11, 13, 23), end: new Date(2026, 11, 14, 2) }, from, to), true);
    assert.equal(overlaps({ start: new Date(2026, 11, 14) }, from, to), false);
    assert.equal(overlaps({ start: new Date(2026, 11, 6), end: new Date(2026, 11, 7) }, from, to), false);
});

test("viewList, duration and the options from props", () => {
    assert.deepEqual(viewList(["TIMEGRIDWEEK", "nonsense", "listWeek", "timeGridWeek"], true), ["timeGridWeek", "listWeek"]);
    assert.deepEqual(viewList(undefined, true)[0], "resourceTimelineWeek");
    assert.deepEqual(viewList(undefined, false)[0], "timeGridWeek");
    assert.equal(duration(180), "03:00");
    assert.equal(duration("01:30"), "01:30");
    assert.equal(duration(0), undefined);
    const labels = labelsOf({ today: "Heute" });
    const options = calendarOptions({ view: "dayGridMonth", firstDay: 0, slotDuration: 60, onChange: {}, locale: "de-DE", timeZone: "UTC" }, labels, [{ id: "r" }]);
    assert.equal(options.view, "dayGridMonth");
    assert.equal(options.editable, true);
    assert.equal(options.selectable, false);
    assert.equal(options.firstDay, 0);
    // the module's own toolbar navigates: EventCalendar's stays empty
    assert.deepEqual(options.headerToolbar, { start: "", center: "", end: "" });
    assert.equal(options.views.resourceTimelineWeek.slotDuration, "01:00");
    assert.equal(calendarOptions({}, labels, []).views.resourceTimelineDay.slotDuration, "01:00");
    assert.equal(calendarOptions({}, labels, []).views.resourceTimelineWeek.slotDuration, "03:00");
    assert.equal(calendarOptions({}, labels, [{ id: "r" }]).views.resourceTimelineWeek.slotDuration, "03:00", "the week's default step");
    assert.equal(options.timeZone, "UTC");
    assert.deepEqual(changedKeys({ a: 1, b: [1] }, { a: 1, b: [2], c: 3 }), ["b", "c"]);
});

test("ICS: RFC 5545 escapes, folding at 75 octets, UTC times and whole days", () => {
    assert.equal(escapeText("a;b,c\\d\ne"), "a\\;b\\,c\\\\d\\ne");
    assert.equal(escapeText("a\rb\r\nc\u0000\u000b\u001f\u007f\td"), "a\\nb\\nc\td", "every line break escaped, no control character but the tab");
    for (let code = 0; code < 32; code++) if (![9, 10, 13].includes(code)) assert.equal(escapeText(`a${String.fromCharCode(code)}b`), "ab", code.toString(16));
    for (const text of ["ä".repeat(60), "a".repeat(200)]) {
        const folded = fold("DESCRIPTION:" + text);
        for (const line of folded.split("\r\n")) assert.ok(new TextEncoder().encode(line).length <= 75, line);
        assert.equal(folded.replace(/\r\n /g, ""), "DESCRIPTION:" + text);
    }
    assert.equal(dateProperty("DTSTART", new Date(2026, 11, 8, 22, 0), false, "Europe/Berlin"), "DTSTART:20261208T210000Z");
    assert.equal(dateProperty("DTSTART", new Date(2026, 6, 8, 22, 0), false, "Europe/Berlin"), "DTSTART:20260708T200000Z", "summer time");
    assert.equal(dateProperty("DTEND", new Date(2026, 11, 8, 9, 0), false, "+02:00"), "DTEND:20261208T070000Z");
    assert.equal(dateProperty("DTSTART", new Date(2026, 11, 24), true, "UTC"), "DTSTART;VALUE=DATE:20261224");
    const ics = toIcs([{ id: "a,1", title: "Patch; Ring 0", start: new Date(2026, 11, 8, 22), end: new Date(2026, 11, 9, 1), description: "x;\\\nATTACH:y" }], { timeZone: "UTC", now: new Date(Date.UTC(2026, 11, 13, 12)) });
    assert.match(ics, /^BEGIN:VCALENDAR\r\nVERSION:2\.0\r\n/);
    assert.match(ics, /\r\nUID:a\\,1@eventcalendar\.psu\r\nDTSTAMP:20261213T120000Z\r\nDTSTART:20261208T220000Z\r\nDTEND:20261209T010000Z\r\nSUMMARY:Patch\\; Ring 0\r\nDESCRIPTION:x\\;\\\\\\nATTACH:y\r\n/);
    assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
    assert.doesNotMatch(ics, /TZID/);
    assert.ok(toIcs([{ id: "1", title: "ä".repeat(100), start: new Date(2026, 11, 8) }]).split("\r\n").every((line) => Buffer.byteLength(line) <= 75), "long lines are folded");
});

test("export rows: wall-clock dates, resource titles, type labels, labelled details", () => {
    const types = typeList([{ name: "patch", label: "Patch window" }], []);
    const events = toCalendarEvents([{ id: "1", title: "T", start: "2026-12-08T22:00:00", resourceIds: ["r0", "r1"], type: "patch", details: [{ label: "Owner", kind: "text", value: "Ops" }] }], types)
        .map((e) => ({ ...e, start: new Date(2026, 11, 8, 22), end: null }));
    const titles = new Map([["r0", "Ring 0"]]);
    const rows = exportRows(events, (id) => titles.get(id) ?? id, (name) => typeOf(types, name)?.label ?? name);
    assert.deepEqual(rows, [{ id: "1", title: "T", start: "2026-12-08T22:00:00", end: null, allDay: false, resources: "Ring 0, r1", type: "Patch window", details: "Owner: Ops" }]);
    const csv = exportFile("csv", events, { fileName: "plan 12/2026", locale: "en-US", resourceTitle: (id) => id, typeLabel: (n) => n });
    assert.equal(csv.name, "plan 12_2026.csv");
    assert.match(csv.data, /^\uFEFFId,Title,Start,End,All day,Resources,Type,Details\r\n1,T,/);
    assert.equal(exportFile("json", events, { resourceTitle: (id) => id, typeLabel: (n) => n }).name, "calendar.json");
    assert.equal(exportFile("ics", events, { timeZone: "UTC", resourceTitle: (id) => id, typeLabel: (n) => n }).mime, "text/calendar;charset=utf-8");
    // JSON keeps the structure of the data, not the flat row
    const json = JSON.parse(exportFile("json", events, { resourceTitle: (id) => titles.get(id) ?? id, typeLabel: (n) => n }).data);
    assert.deepEqual(json[0].resourceIds, ["r0", "r1"]);
    assert.deepEqual(json[0].resources, ["Ring 0", "r1"]);
    assert.deepEqual(json[0].details, [{ label: "Owner", kind: "text", value: "Ops" }]);
});

test("export: a cell that starts like a formula is written as text in CSV, and a title's line break stays inside the ICS field", () => {
    const events = toCalendarEvents(["=SUM(A1)", "+A1", "-A1", "@cmd", "line one\nline two"].map((title, i) => ({ id: String(i), title, start: "2026-12-08T22:00:00" })), [])
        .map((e) => ({ ...e, start: new Date(2026, 11, 8, 22), end: null }));
    const options = { locale: "en-US", timeZone: "UTC", resourceTitle: (id) => id, typeLabel: (n) => n };
    const csv = exportFile("csv", events, options).data;
    for (const cell of ["'=SUM(A1)", "'+A1", "'-A1", "'@cmd"]) assert.ok(csv.includes(`,${cell},`), cell);
    const ics = exportFile("ics", events, options).data;
    assert.match(ics, /\r\nSUMMARY:line one\\nline two\r\n/);
    assert.doesNotMatch(ics, /\r\nline two/);
});

test("endpoint answers: JSON text, nested arrays joined, anything else no rows", () => {
    assert.deepEqual(parseAnswer('{"a":1}'), { a: 1 });
    assert.equal(parseAnswer("not json"), "not json");
    assert.deepEqual(rowsOf(parseAnswer('[[{"id":"1"},{"id":"2"}]]')), [{ id: "1" }, { id: "2" }]);
    assert.deepEqual(rowsOf([{ id: "1" }]), [{ id: "1" }]);
    assert.deepEqual(rowsOf(parseAnswer('{"id":"1"}')), []);
    assert.deepEqual(rowsOf(parseAnswer("text")), []);
});

test("the default labels cover every control and -Labels overrides single words", () => {
    const labels = labelsOf({ search: "Suche", unknown: "x" });
    assert.equal(labels.search, "Suche");
    assert.equal(labels.today, "Today");
    assert.equal(labels.unknown, undefined);
});

test("toCalendarEvents leaves out rows whose start is not an ISO date, and an end that is not one", () => {
    const events = toCalendarEvents([
        { id: 1, start: "14.12.2026" },
        { id: 2, start: 1765700000000 },
        { id: 3, start: "2026-12-14T09:00:00", end: "later" },
        { id: 4, start: "2026-12-14", end: "2026-12-15", allDay: true }
    ], []);
    assert.deepEqual(events.map((e) => e.id), ["3", "4"]);
    assert.equal(events[0].end, undefined);
    assert.equal(events[1].end, "2026-12-15");
});

test("currentRows: rows handed over across PSU's remount win while the props are the ones they replaced", () => {
    const mountEvents = [{ id: 1 }];
    const mountResources = [];
    const props = { events: mountEvents, resources: mountResources };
    assert.equal(currentRows(null, props).events, mountEvents);
    const handed = { from: { events: mountEvents, resources: mountResources }, events: [{ id: 2 }], resources: [{ id: "r" }] };
    assert.deepEqual(currentRows(handed, props), { events: handed.events, resources: handed.resources });
    // new rows from Set-UDEventCalendarData after the remount win over the handed-over ones
    const newer = [{ id: 3 }];
    assert.equal(currentRows(handed, { events: newer, resources: mountResources }).events, newer);
});

test("an event's content: the title first, time only for timed events, text nodes only; the tip tells all", () => {
    // the few DOM calls content.js makes, without a browser
    globalThis.document = { createElement: () => ({ className: "", textContent: "", title: "" }) };
    try {
        const timed = eventContent({ event: { title: "<b>Patch</b>", allDay: false, extendedProps: { subtitle: "Team" } }, timeText: "20:00", view: { type: "dayGridMonth" } });
        assert.deepEqual(timed.domNodes.map((n) => n.textContent), ["<b>Patch</b>", "20:00", "Team"]);
        assert.equal(eventTip({ event: { title: "Patch", allDay: false, extendedProps: { subtitle: "Team" } }, timeText: "20:00" }), "20:00 · Patch · Team");
        assert.equal(eventTip({ event: { title: "On call", allDay: true, extendedProps: {} }, timeText: "0:00" }), "On call");
        const allDay = eventContent({ event: { title: "On call", allDay: true, extendedProps: {} }, timeText: "0:00", view: { type: "timeGridWeek" } });
        assert.deepEqual(allDay.domNodes.map((n) => n.textContent), ["On call"]);
    } finally {
        delete globalThis.document;
    }
});

test("the time of a chip in the week: the start alone only where the chip starts at the event's start", () => {
    const element = () => ({ className: "", textContent: "", children: [], append(c) { this.children.push(c); }, get lastChild() { return this.children.at(-1); }, setAttribute() {} });
    globalThis.document = { createElement: element };
    const texts = (start, end, timeText, locale) => eventContent({ event: { title: "Job", allDay: false, start, end, extendedProps: {} }, timeText, view: { type: "timeGridWeek" } }, locale)
        .domNodes[1].children.map((c) => c.textContent);
    const at = (day, hour, minute = 0) => new Date(2027, 0, day, hour, minute);
    try {
        assert.deepEqual(texts(at(4, 9), at(4, 9, 30), "09:00\u201309:30", "en-GB"), ["09:00\u201309:30", "9:00"]);
        assert.deepEqual(texts(at(4, 10), at(4, 12), "10:00\u202fAM \u2013 12:00\u202fPM", "en-US"), ["10:00 AM \u2013 12:00 PM", "10:00 AM"]);
        // up to midnight, the part after midnight, and an hour the browser's clock skipped
        assert.deepEqual(texts(at(4, 23, 30), at(5, 0), "23:30\u201300:00", "de-DE"), ["23:30\u201300:00", "23:30"]);
        assert.deepEqual(texts(at(4, 12), at(5, 0, 15), "12:00 \u2013 12:15 AM", "en-US"), ["12:00 \u2013 12:15 AM"]);
        assert.deepEqual(texts(at(4, 3, 30), at(4, 4), "02:30\u201303:00", "de-DE"), ["02:30\u201303:00"]);
        // languages with other digits or separators: the skipped hour is found there as well
        for (const locale of ["ar-EG", "fa-IR", "fr-CA"]) {
            const time = (date) => new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" }).format(date);
            const range = `${time(at(4, 9))} \u2013 ${time(at(4, 10))}`;
            assert.equal(texts(at(4, 9), at(4, 10), range, locale).length, 2, locale);
            assert.equal(texts(at(4, 8), at(4, 10), range, locale).length, 1, locale);
        }
    } finally {
        delete globalThis.document;
    }
});

test("a short event gets a spacer only where its chip would cover a later event in its row", () => {
    const at = (hour, minute = 0) => new Date(2027, 0, 4, hour, minute);
    const event = (n, start, end, resourceIds = ["a"], more = {}) => ({ id: "same", layoutGroup: String(n), start, end, resourceIds, extendedProps: { type: "Patch", search: "x" }, ...more });
    const size = { least: 60 * 60, slack: 5 * 60, from: at(0) };
    const spans = (events, s = size) => spacersFor(events, s).map((e) => [e.layoutGroup, e.start.getHours() * 60 + e.start.getMinutes(), e.end.getHours() * 60 + e.end.getMinutes()]);
    const short = event(0, at(9), at(9, 10));
    assert.deepEqual(spans([event(1, at(9, 10), at(12)), short]), [["0", 550, 600]]);
    // not beside: another row, far enough away, already overlapping in time (EventCalendar stacks those), or alone
    for (const other of [event(1, at(9, 10), at(12), ["b"]), event(1, at(9, 56), at(12)), event(1, at(9, 5), at(12))]) assert.deepEqual(spans([short, other]), []);
    assert.deepEqual(spans([short]), []);
    // one of two rows is enough; an event without a length; one that began before the shown range
    assert.equal(spans([event(0, at(9), at(9, 10), ["a", "b"]), event(1, at(9, 30), at(12), ["b"])]).length, 1);
    assert.deepEqual(spans([event(0, at(9), at(9)), event(1, at(9), at(12))]), [["0", 540, 600]]);
    assert.deepEqual(spans([event(1, at(9), at(12)), event(0, at(9), at(9)), event(2, at(9), at(9))]).map(([n]) => n), ["0", "2"]);
    assert.deepEqual(spans([event(0, at(1), at(9, 10)), event(1, at(9, 10), at(12))], { ...size, from: at(9) }), [["0", 550, 600]]);
    const [spacer] = spacersFor([short, event(1, at(9, 10), at(12))], size);
    assert.ok(isSpacer(spacer) && !isSpacer(short));
    // a row from any source is an event, whatever its id is
    assert.ok(!isSpacer({ ...short, id: "udec-spacer:0" }));
    assert.equal(spacer.extendedProps, short.extendedProps);
});

test("the run history's date labels thin out to what fits and always show the newest run", async () => {
    const { labelStep, labelShown } = await import("../../modules/PowerShellUniversal.Component.EventCalendar/Components/historyAxis.js");
    assert.equal(labelStep(10, 1000, 40, 8), 1);
    // a slot of 30 px, labels of 70 px: one and a half labels and the gap take four slots
    assert.equal(labelStep(10, 300, 70, 8), 4);
    assert.equal(labelStep(1, 300, 70, 8), 1);
    assert.equal(labelStep(10, 0, 70, 8), 1);
    assert.deepEqual([...Array(10).keys()].filter((i) => labelShown(i, 10, 4)), [1, 5, 9]);
});

test("full screen is offered only where the browser has the API", async () => {
    const { fullScreenSupported } = await import("../../shared/js/fullScreen.js");
    assert.equal(fullScreenSupported(undefined), false);
    assert.equal(fullScreenSupported({ fullscreenEnabled: false }), false);
    // Node has no HTMLElement, so no requestFullscreen either
    assert.equal(fullScreenSupported({ fullscreenEnabled: true }), false);
});

test("the run history is one Tab stop: the arrows move to a neighbour, Home and End to the ends", async () => {
    const { runForKey } = await import("../../modules/PowerShellUniversal.Component.EventCalendar/Components/historyAxis.js");
    assert.equal(runForKey("ArrowLeft", 3, 5), 2);
    assert.equal(runForKey("ArrowRight", 3, 5), 4);
    assert.equal(runForKey("ArrowRight", 4, 5), 4);
    assert.equal(runForKey("ArrowLeft", 0, 5), 0);
    assert.equal(runForKey("Home", 3, 5), 0);
    assert.equal(runForKey("End", 1, 5), 4);
    assert.equal(runForKey("Tab", 1, 5), null);
});

test("the labels of the frame, the panel and the run history have English defaults", () => {
    const labels = labelsOf(null);
    for (const key of ["enlarge", "reduce", "fullScreen", "exitFullScreen", "collapse", "expand", "ok", "slow", "failed", "planned", "average", "runs"]) assert.ok(labels[key], key);
});

test("the divider: the panel's share stays between its limits; arrows step, Home gives the panel its least width, End its most", async () => {
    const { SPLIT, SPLIT_KEYS, clampSplit, moveTo, splitForKey, splitLimits } = await import("../../modules/PowerShellUniversal.Component.EventCalendar/Components/split.js");
    assert.equal(clampSplit(10), SPLIT.min);
    assert.equal(clampSplit(99), SPLIT.max);
    // not rounded: on a wide frame a whole percent is a jump of many pixels
    assert.equal(clampSplit(37.6), 37.6);
    assert.equal(splitForKey("ArrowLeft", 40), 40 + SPLIT.step);
    assert.equal(splitForKey("ArrowRight", 40), 40 - SPLIT.step);
    assert.equal(splitForKey("ArrowRight", SPLIT.min), SPLIT.min);
    assert.equal(splitForKey("ArrowLeft", SPLIT.max), SPLIT.max);
    assert.equal(SPLIT.step, 2);
    assert.equal(splitForKey("Home", 40), SPLIT.min);
    assert.equal(splitForKey("End", 40), SPLIT.max);
    assert.deepEqual([...SPLIT_KEYS], ["ArrowLeft", "ArrowRight", "Home", "End"]);
    // on a right-to-left page the panel is on the left: the arrows still point where the divider goes
    assert.equal(splitForKey("ArrowLeft", 40, SPLIT, { rtl: true }), 38);
    assert.equal(splitForKey("ArrowRight", 40, SPLIT, { rtl: true }), 42);
    // a step over the width of the token stops there, a step from it goes on; Home still goes to the limit
    assert.equal(splitForKey("ArrowLeft", 24, SPLIT, { tokenShare: 24.3 }), 24.3);
    assert.equal(splitForKey("ArrowRight", 26, SPLIT, { tokenShare: 24.3 }), 24.3);
    assert.equal(splitForKey("ArrowLeft", 24.3, SPLIT, { tokenShare: 24.3 }), 26.3);
    assert.equal(splitForKey("Home", 40, SPLIT, { tokenShare: 24.3 }), SPLIT.min);
    // the limits include the width of the panel's token, when it is less than 20 % or more than 60 % of the frame
    assert.deepEqual(splitLimits({ width: 1000, divider: 10 }, 340), { min: 20, max: 60 });
    assert.deepEqual(splitLimits({ width: 3400, divider: 0 }, 340), { min: 10, max: 60 });
    assert.deepEqual(splitLimits({ width: 1000, divider: 0 }, 700), { min: 20, max: 70 });
    // but the calendar keeps 20 %
    assert.deepEqual(splitLimits({ width: 1000, divider: 10 }, 1500), { min: 20, max: 79 });
    // back at the width of the token the moved state ends
    const frame = { width: 3400, divider: 0 };
    assert.deepEqual(moveTo(30, frame, 340), { share: 30, tokenWidth: 340 });
    assert.equal(moveTo(5, frame, 340), null);
    assert.equal(moveTo(10.01, frame, 340), null);
    assert.equal(moveTo(10.1, frame, 340, 4), null);
    assert.deepEqual(moveTo(10.2, frame, 340, 4), { share: 10.2, tokenWidth: 340 });
});

test("the timeline opens at the current time, else at the first event, past the resource column", async () => {
    const { scrollTarget } = await import("../../modules/PowerShellUniversal.Component.EventCalendar/Components/timelineScroll.js");
    // now 900 px from the box's edge, the column 200 px, one slot as margin, scrolled 0
    assert.equal(scrollTarget({ now: 900, events: [400, 300], sidebar: 200, margin: 120, scroll: 0 }), 580);
    assert.equal(scrollTarget({ now: null, events: [700, 500], sidebar: 200, margin: 120, scroll: 100 }), 280);
    // never before the start, nothing to go to
    assert.equal(scrollTarget({ now: 250, events: [], sidebar: 200, margin: 120, scroll: 0 }), 0);
    assert.equal(scrollTarget({ now: null, events: [], sidebar: 200, margin: 120, scroll: 50 }), null);
});

test("the display row: today in the calendar's time zone, the title and whether Today is off", () => {
    // 23:30 UTC on 14 December is already the 15th east of UTC and still the 14th west of it
    const now = new Date(Date.UTC(2026, 11, 14, 23, 30));
    assert.equal(todayIn("UTC", now), "2026-12-14");
    assert.equal(todayIn("+02:00", now), "2026-12-15");
    assert.equal(todayIn("-05:00", now), "2026-12-14");
    assert.equal(todayIn("Asia/Tokyo", now), "2026-12-15");
    assert.equal(todayIn("Not/AZone", now), todayIn("local", now));
    const week = { type: "timeGridWeek", title: "Dec 14 - 20, 2026", currentStart: new Date(2026, 11, 14), currentEnd: new Date(2026, 11, 21) };
    const shown = navState(week, { prev: "Previous week", next: "Next week" }, "UTC", now);
    assert.deepEqual(shown, { view: "timeGridWeek", title: "Dec 14 - 20, 2026", prev: "Previous week", next: "Next week", hasToday: true });
    // the end is not part of the period
    assert.equal(navState({ ...week, currentStart: new Date(2026, 11, 7), currentEnd: new Date(2026, 11, 14) }, {}, "UTC", now).hasToday, false);
    assert.equal(navState(week, undefined, "UTC", now).prev, "Previous");
    assert.equal(navChanged(null, shown), true);
    assert.equal(navChanged(shown, { ...shown }), false);
    assert.equal(navChanged(shown, { ...shown, view: "listWeek" }), true);
});

test("the theme option keeps EventCalendar's classes, adds the module's to the keys a version has, and names each view's kind", async () => {
    const { theme, withViewThemes, THEME_HOOKS } = await import("../../modules/PowerShellUniversal.Component.EventCalendar/Components/theme.js");
    const themed = theme({ main: "ec-main", event: "ec-event", weekdays: ["ec-sun"] });
    assert.equal(themed.main, `ec-main ${THEME_HOOKS.main}`);
    assert.equal(themed.event, "ec-event");
    assert.deepEqual(themed.weekdays, ["ec-sun"]);
    assert.equal("sidebar" in themed, false, "a key the installed version lacks is not invented");
    const views = withViewThemes({ resourceTimelineWeek: { slotDuration: "03:00" } });
    assert.equal(views.resourceTimelineWeek.slotDuration, "03:00");
    assert.equal(views.resourceTimelineWeek.theme({ view: "ec-timeline ec-week-view" }).view, "ec-timeline ec-week-view udec-view-timeline");
    assert.equal(views.listWeek.theme({ view: "ec-list" }).view, "ec-list udec-view-list");
});

test("a malformed -Locale falls back to the browser's language instead of stopping the calendar", async () => {
    const { localeOf } = await import("../../modules/PowerShellUniversal.Component.EventCalendar/Components/options.js");
    assert.equal(localeOf("de-de"), "de-DE");
    for (const bad of ["de_DE!", "", "  ", null, 42]) assert.equal(localeOf(bad), undefined, String(bad));
    assert.equal("locale" in calendarOptions({ locale: "not a tag" }, {}, []), false);
});

test("a failed endpoint is told from an answer: PSU's error record, as text or parsed", async () => {
    const record = [{ errorRecords: [{ location: "" }], type: "error", refreshInterval: 0 }];
    assert.equal(isFailure(record), true);
    assert.equal(isFailure(parseAnswer(JSON.stringify(record))), true);
    assert.equal(isFailure([{ id: "1", type: "error" }]), false, "an event of the type error is an answer");
    for (const answer of [[], null, [{ id: "1" }], { type: "x" }]) assert.equal(isFailure(answer), false);
});

test("a called endpoint failed when its script or the request failed, not when it answered or returned nothing", async () => {
    const failed = (answer) => callEndpoint(() => answer).then(isFailure);
    const record = [{ errorRecords: [{ location: "" }], type: "error", refreshInterval: 0 }];
    assert.equal(await failed(Promise.resolve(JSON.stringify(record))), true);
    assert.equal(await failed(Promise.reject(new Error("offline"))), true);
    for (const answer of [undefined, Promise.resolve(""), Promise.resolve([]), Promise.resolve('[{"id":"1"}]')]) assert.equal(await failed(answer), false);
});

test("the help of -Labels names every label key except the view names", async () => {
    const { readFileSync } = await import("node:fs");
    const { VIEWS } = await import("../../modules/PowerShellUniversal.Component.EventCalendar/Components/options.js");
    const help = readFileSync(new URL("../../modules/PowerShellUniversal.Component.EventCalendar/Public/New-UDEventCalendar.ps1", import.meta.url), "utf8");
    const listed = /\.PARAMETER Labels([\s\S]*?)\.PARAMETER/.exec(help)[1];
    const missing = Object.keys(labelsOf()).filter((k) => !VIEWS.includes(k) && !new RegExp(`\\b${k}\\b`).test(listed));
    assert.deepEqual(missing, []);
});

test("the filter hides all events of the range: their count; one shown or none there: 0", async () => {
    const { hiddenByFilter } = await import("../../modules/PowerShellUniversal.Component.EventCalendar/Components/events.js");
    const ev = (type, search) => ({ extendedProps: { type, search } });
    const week = [ev("patch", "ring 0"), ev("backup", "file servers")];
    assert.equal(hiddenByFilter(week, "zzz", new Set()), 2);
    assert.equal(hiddenByFilter(week, "", new Set(["patch", "backup"])), 2);
    assert.equal(hiddenByFilter(week, "ring", new Set()), 0);
    assert.equal(hiddenByFilter([], "zzz", new Set()), 0);
});

test("a week of hours opens an hour before now when the week holds today, else before its first timed event", async () => {
    const { clockIn, openTime } = await import("../../modules/PowerShellUniversal.Component.EventCalendar/Components/navigation.js");
    const view = { activeStart: new Date(2026, 11, 14), activeEnd: new Date(2026, 11, 21) };
    const events = [{ start: new Date(2026, 11, 15, 20, 0), allDay: false }, { start: new Date(2026, 11, 16, 0, 0), allDay: true }, { start: new Date(2026, 11, 17, 9, 30), allDay: false }];
    assert.equal(openTime(view, events, { date: "2026-12-16", minutes: 14 * 60 + 10 }), "13:10:00");
    assert.equal(openTime(view, events, { date: "2026-12-30", minutes: 600 }), "08:30:00");
    assert.equal(openTime(view, [], { date: "2026-12-30", minutes: 600 }), null);
    assert.equal(openTime(view, events, { date: "2026-12-14", minutes: 20 }), "00:00:00");
    const now = new Date(Date.UTC(2026, 11, 14, 23, 30));
    assert.deepEqual(clockIn("UTC", now), { date: "2026-12-14", minutes: 23 * 60 + 30 });
    assert.deepEqual(clockIn("+02:00", now), { date: "2026-12-15", minutes: 90 });
    assert.deepEqual(clockIn("Europe/Berlin", now), { date: "2026-12-15", minutes: 30 });
    assert.equal(clockIn("No/Such_Zone", now).date, clockIn("local", now).date);
});

test("a time zone the browser does not know falls back to local; names Intl knows pass", async () => {
    const { timeZoneOf } = await import("../../modules/PowerShellUniversal.Component.EventCalendar/Components/dates.js");
    assert.equal(timeZoneOf(undefined), "local");
    assert.equal(timeZoneOf("utc"), "UTC");
    assert.equal(timeZoneOf("+02:00"), "+02:00");
    assert.equal(timeZoneOf("Europe/Berlin"), "Europe/Berlin");
    assert.equal(timeZoneOf("CET"), "CET");
    assert.equal(timeZoneOf("GMT"), "GMT");
    assert.equal(timeZoneOf("Mars/Olympus_Mons"), "local");
    const { toIcs } = await import("../../modules/PowerShellUniversal.Component.EventCalendar/Components/ics.js");
    assert.doesNotThrow(() => toIcs([{ id: "1", title: "a", start: new Date(2026, 11, 14, 9), end: new Date(2026, 11, 14, 10), allDay: false }], { timeZone: "Mars/Olympus_Mons" }));
});

test("a run history without a plan has none: null, missing or empty is not a plan of 0", () => {
    const runs = [{ value: 5, state: "ok" }];
    for (const planned of [null, undefined, ""]) {
        assert.equal(normalizeBlocks([{ label: "Runs", kind: "history", runs, planned }])[0].planned, null, String(planned));
    }
    assert.equal(normalizeBlocks([{ label: "Runs", kind: "history", runs }])[0].planned, null);
    assert.equal(normalizeBlocks([{ label: "Runs", kind: "history", runs, planned: 0 }])[0].planned, 0);
});

test("a run history without runs is left out, like an empty list", () => {
    const blocks = normalizeBlocks([{ label: "Runs", kind: "history", runs: [] }, { label: "Bad", kind: "history", runs: [{ value: "x" }] }, { label: "Owner", kind: "text", value: "A" }]);
    assert.deepEqual(blocks.map((b) => b.label), ["Owner"]);
});

test("a click on an event takes the message of a failed delete away; holding it on a touch screen or moving it does not", () => {
    const event = { id: "b2", title: "Change board", start: new Date(2026, 11, 14, 10), end: new Date(2026, 11, 14, 11), allDay: false, resourceIds: [] };
    const forgets = (kind, pointerType) => {
        let count = 0;
        const latest = { current: { props: {}, selectedId: "b2", frame: {}, select: () => {}, forgetDelete: () => { count += 1; } } };
        createHandlers(latest)[kind]({ event, oldEvent: event, jsEvent: { pointerType } });
        return count;
    };
    assert.equal(forgets("eventClick", "mouse"), 1);
    // the grid would move up under the finger
    assert.equal(forgets("eventDrop", "touch"), 0);
    assert.equal(forgets("eventDrop", "mouse"), 0);
});

test("a drop reports -OnChange only when the event changed; after a touch the panel follows the event, after a mouse only its own", () => {
    const at = (hour, resource = "atlas") => ({ id: "b2", title: "Change board", start: new Date(2026, 11, 14, hour), end: new Date(2026, 11, 14, hour + 1), allDay: false, resourceIds: [resource] });
    const run = (kind, event, oldEvent, pointerType, selectedId = null) => {
        const sent = [];
        const selected = [];
        const latest = { current: { props: { onChange: (data) => sent.push(data) }, selectedId, select: (e) => selected.push(e.id) } };
        createHandlers(latest)[kind]({ event, oldEvent, jsEvent: { pointerType } });
        return { sent, selected };
    };
    const held = run("eventDrop", at(10), at(10), "touch", "b1");
    assert.deepEqual(held, { sent: [], selected: ["b2"] });
    assert.deepEqual(run("eventResize", at(10), at(10), "touch").sent, []);
    assert.deepEqual(run("eventDrop", at(10), at(10), "mouse", "b1"), { sent: [], selected: [] });

    const moved = run("eventDrop", at(12), at(10), "touch", "b1");
    assert.deepEqual(moved.selected, ["b2"]);
    assert.equal(moved.sent.length, 1);
    assert.equal(moved.sent[0].kind, "move");
    assert.equal(moved.sent[0].start, "2026-12-14T12:00:00");
    assert.equal(moved.sent[0].oldStart, "2026-12-14T10:00:00");
    assert.equal(run("eventDrop", at(10, "boreal"), at(10), "mouse").sent.length, 1);
    assert.equal(run("eventDrop", { ...at(10), allDay: true }, at(10), "mouse").sent.length, 1);
    assert.equal(run("eventResize", { ...at(10), end: new Date(2026, 11, 14, 13) }, at(10), "mouse").sent[0].kind, "resize");

    assert.deepEqual(run("eventDrop", at(12), at(10), "mouse", "b1").selected, []);
    assert.deepEqual(run("eventDrop", at(12), at(10), "mouse", "b2").selected, ["b2"]);
});

test("a timeline subtitle shows only whole: beside the title and the time, and within the timeline's width", async () => {
    const { hasRoom } = await import("../../modules/PowerShellUniversal.Component.EventCalendar/Components/subtitles.js");
    const box = (left, right) => ({ left, right });
    assert.equal(hasRoom(box(60.4, 90), box(0, 61), 300), true, "edge to edge, rounded");
    assert.equal(hasRoom(box(40, 70), box(0, 61), 300), false, "partly under the time");
    assert.equal(hasRoom(box(61, 400), box(0, 61), 300), false, "wider than the timeline");
    assert.equal(hasRoom(box(200, 239), box(239, 300), 300), true, "right to left");
    assert.equal(hasRoom(box(230, 270), box(239, 300), 300), false, "right to left, partly under the time");
});
