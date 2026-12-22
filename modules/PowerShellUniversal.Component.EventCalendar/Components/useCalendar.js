import { useEffect, useRef } from "react";
import { createCalendar, destroyCalendar, DayGrid, Interaction, List, ResourceTimeline, TimeGrid } from "@event-calendar/core";
import { createHandOver } from "../../../shared/js/handOver.js";
import { useLatest } from "../../../shared/js/useLatest.js";
import { watchDayPopup } from "./dayPopup.js";
import { changedKeys } from "./options.js";
import { watchSubtitles } from "./subtitles.js";
import { theme, withViewThemes } from "./theme.js";

/*
 * Our own wrapper around EventCalendar's createCalendar/setOption/destroyCalendar (its public API;
 * nothing inside it is touched). The calendar is created once per mount; later option changes go
 * through setOption, only for the keys whose value changed, so a reader's view and date stay.
 *
 * PSU remounts the component on a light/dark switch and when a modal opens (shared/js/handOver.js):
 * the old calendar hands its view, date and the reader's state to the new one under its id. The new
 * one renders before the old one is removed, so it takes the state in its mount effect, which React
 * runs after the old one's cleanup.
 */
const PLUGINS = [ResourceTimeline, TimeGrid, DayGrid, List, Interaction];
const handOver = createHandOver();

/**
 * @param {string} id the component id
 * @param {React.RefObject<HTMLElement>} host
 * @param {(calendar: object | null) => void} attach receives the calendar after it is created, null after it is destroyed
 * @param {object} options plain options (compared as JSON) plus callbacks (set once)
 * @param {() => object} readState what a remount must keep (view and date are added here)
 * @param {(state: object, calendar: object) => void} resume restores the reader's state after a remount
 */
export function useCalendar(id, host, attach, options, readState, resume) {
    const calendar = useRef(null);
    const applied = useRef(null);
    const keep = useLatest(readState);
    const restore = useLatest(resume);
    useEffect(() => {
        const resumed = handOver.take(id);
        const start = resumed ? { ...options, view: resumed.view || options.view, date: resumed.date || options.date } : { ...options };
        // EventCalendar takes the timeline's column width as a number; it comes from the theme token
        const slotWidth = parseFloat(getComputedStyle(host.current).getPropertyValue("--udec-slot-width"));
        if (Number.isFinite(slotWidth) && slotWidth > 0) start.slotWidth = slotWidth;
        // set at creation only: setOption("theme") would start again from EventCalendar's defaults
        start.theme = theme;
        start.views = withViewThemes(start.views);
        const ec = createCalendar(host.current, PLUGINS, start);
        calendar.current = ec;
        applied.current = options;
        attach(ec);
        if (resumed) restore.current(resumed, ec);
        const state = keep;
        const unwatch = [watchSubtitles(host.current), watchDayPopup(host.current)];
        return () => {
            unwatch.forEach((stop) => stop());
            const view = ec.getView();
            // the reader's state at this moment, not at mount: read through the latest-value ref
            // the calendar's own date, not the view's start: a month keeps the day the reader was on
            handOver.give(id, { ...state.current(), view: view.type, date: ec.getOption("date") });
            calendar.current = null;
            attach(null);
            destroyCalendar(ec);
        };
        // created once per mount; later changes go through setOption below
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    useEffect(() => {
        const ec = calendar.current;
        if (!ec) return;
        for (const key of changedKeys(applied.current, options)) {
            // a changed -View or -Date applies; the reader's own choice stays otherwise
            ec.setOption(key, options[key]);
        }
        applied.current = options;
    });
}
