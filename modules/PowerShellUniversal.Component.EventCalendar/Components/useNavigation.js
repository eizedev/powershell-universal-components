import { useState } from "react";
import { navChanged, navState } from "./navigation.js";

/*
 * The toolbar's display row drives EventCalendar through its public methods (prev, next, gotoDate,
 * setOption); EventCalendar's own toolbar is off (options.js). `sync` reads the shown period back: after
 * each command, when EventCalendar reports a new range (handlers.js datesSet) and after every render,
 * where new options (-View, -Date, -Locale) may have changed it. It sets state only on a change.
 */
export function useNavigation(calendar, timeZone) {
    const [nav, setNav] = useState(null);
    const sync = () => {
        const ec = calendar.current;
        if (!ec) return;
        const next = navState(ec.getView(), ec.getOption("buttonText"), timeZone);
        setNav((now) => (navChanged(now, next) ? next : now));
    };
    const run = (fn) => () => {
        const ec = calendar.current;
        if (!ec) return;
        fn(ec);
        sync();
    };
    const go = {
        prev: run((ec) => ec.prev()),
        next: run((ec) => ec.next()),
        // without a date: today in the calendar's time zone
        today: run((ec) => ec.gotoDate()),
        view: (name) => run((ec) => ec.setOption("view", name))()
    };
    return { nav, sync, go };
}
