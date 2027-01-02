import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { KBarPortal, KBarProvider, useKBar, useMatches, VisualState } from "kbar";
import { callEndpoint, partsOf } from "../../../shared/js/endpointAnswer.js";
import { addressOf, linkOf, openPage } from "../../../shared/js/pages.js";
import { useLatest } from "../../../shared/js/useLatest.js";
import { Dialog } from "./Dialog";
import { commandpaletteLabels } from "./labels.js";
import { isShort, readQuery, wantedOf } from "./query.js";
import { Icon, Keys } from "./Row";
import { keysOf, NO_KEY, toKbar } from "./shortcut.js";
import { useCommands } from "./useCommands.js";
import { useEntries } from "./useEntries.js";
import { leadsHere, useRecent } from "./useRecent.js";
import { useSources } from "./useSources.js";
import { messageOf, sectionsFor } from "./view.js";

const NONE = [];

/** Does what an entry is for: opens its address or runs its script. */
async function carryOut(entry, { palette, labels }, newTab) {
    const link = linkOf(entry.href);
    if (link?.page && !newTab) return openPage(link.page);
    if (link) return window.open(link.page ? addressOf(link.page) : link.address, "_blank", "noopener");
    if (entry.script) return callEndpoint(palette[entry.script], {});
    if (!entry.run) return null;
    const answer = await callEndpoint(palette.onRun, { source: entry.source.slice("found/".length), run: entry.run });
    if (partsOf(answer).includes("expired")) window.UniversalDashboard?.toaster?.show?.({ message: labels.expired });
    return answer;
}

/** What starts a search. The one source of -OnSearch has no prefix, so with -PrefixOnly it waits for Enter. */
const startOf = ({ prefixOnly, oneSource }, minimum) => (oneSource && prefixOnly ? { minimum: Infinity, prefixOnly: false } : { minimum, prefixOnly: Boolean(prefixOnly) });

/** The entries a search found, for the list and, with their own entries, for kbar. */
function useFound(groups, labels, perform) {
    const items = useMemo(() => groups.flatMap((group) => group.items.map((item) => ({ item, source: `found/${group.name}` }))), [groups]);
    return useEntries(items, labels, perform);
}

function Palette({ palette, labels, shortcut }) {
    const { id, user = "", noRecent, minSearchLength = 3, oneSource } = palette;
    const sources = palette.sources ?? NONE;
    const maxRecent = noRecent ? 0 : palette.maxRecent ?? 5;
    const { query: kbar, open, text, root, actions: known } = useKBar((state) => ({
        open: state.visualState === VisualState.showing || state.visualState === VisualState.animatingIn,
        text: state.searchQuery,
        root: state.currentRootActionId ?? null,
        actions: state.actions
    }));
    const [chosen, setChosen] = useState(null);
    const [forced, setForced] = useState("");
    // what stood in the field before the reader opened an entry, to go back to
    const [before, setBefore] = useState({});
    const [wasOpen, setWasOpen] = useState(open);
    if (wasOpen !== open) {
        // each opening starts anew
        setWasOpen(open);
        setChosen(null);
        setForced("");
        setBefore({});
    }

    // the next opening starts with an empty field. Not at the opening itself: an entry's shortcut opens inside that entry
    const reset = useCallback(() => { kbar.setSearch(""); kbar.setCurrentRootAction(null); }, [kbar]);

    const latestRef = useLatest({ palette, labels });
    const keeperRef = useRef(null);
    const perform = useCallback((entry, newTab = false) => {
        keeperRef.current(entry);
        carryOut(entry, latestRef.current, newTab);
    }, [latestRef]);

    const own = useEntries(useMemo(() => (palette.items ?? NONE).map((item) => ({ item, source: "item" })), [palette.items]), labels, perform);
    const [kept, keep] = useRecent({ id, user, max: maxRecent, entries: own, closed: useMemo(() => sources.filter((source) => source.restricted).map((source) => source.name), [sources]) });
    useEffect(() => { keeperRef.current = keep; }, [keep]);
    const names = sources.map((source) => source.name).join("\n");
    // a hit from a source the reader may not search any more is gone
    const keptFound = useEntries(useMemo(() => kept.filter((one) => one.found && names.split("\n").includes(one.source)).map((one) => ({ item: one.found, source: "recent" })), [kept, names]), labels, perform);

    const inside = root ? known[root]?.entry ?? null : null;
    const asked = { sources, query: readQuery(text, sources, chosen), ...startOf(palette, minSearchLength), forced };
    const { groups, retry } = useSources({ palette, sources, wanted: open ? wantedOf(asked) : {}, paused: inside !== null });
    const found = useFound(groups, labels, perform);
    const { results, rootActionId } = useMatches();

    const recent = kept
        .map((one) => (one.id ? own.find((entry) => entry.id === one.id) : keptFound.find((entry) => entry.item === one.found)))
        .filter((entry) => entry && !leadsHere(entry))
        .slice(0, maxRecent);
    const sections = sectionsFor({
        results: (rootActionId ?? null) === root ? results : NONE,
        inside,
        query: asked.query,
        recent,
        groups: groups.map((group) => (oneSource ? { ...group, heading: labels.found, failed: labels.searchFailed } : group)),
        found: (name) => found.filter((entry) => !entry.parent && entry.source === `found/${name}`),
        offered: inside || !asked.query.text ? NONE : sources.filter((source) => asked.prefixOnly || source.prefixOnly),
        short: isShort(asked),
        few: asked.query.text.length < minSearchLength,
        order: palette.sectionOrder ? [palette.sectionOrder].flat() : NONE,
        labels
    });

    const close = () => kbar.setVisualState(VisualState.animatingOut);
    const enter = (entry) => {
        setBefore({ ...before, [entry.id]: { text, root } });
        kbar.setSearch("");
        kbar.setCurrentRootAction(entry.id);
    };
    const back = () => {
        const last = before[inside?.id];
        kbar.setSearch(last?.text ?? "");
        if (inside) kbar.setCurrentRootAction(last?.root ?? null);
        else setChosen(null);
    };
    const steps = { cancel: back, retry: (entry) => retry(entry.target), source: (entry) => setChosen(entry.target), force: () => setForced(asked.query.text) };
    const actions = {
        reset,
        back,
        open: enter,
        type: (value) => kbar.setSearch(value),
        // kbar asks for its field once more when Enter has already led to another page, and throws without one
        inputRef: (element) => { if (element) kbar.inputRefSetter(element); },
        chooseSource: (name) => setChosen(name),
        choose(entry, { newTab }) {
            if (entry.hasItems) return enter(entry);
            if (Object.hasOwn(steps, entry.step)) return steps[entry.step](entry);
            perform(entry.step === "confirm" ? entry.parent : entry, newTab);
            return close();
        }
    };

    useCommands(id, (command, search) => {
        if (search) kbar.setSearch(String(search));
        kbar.setVisualState(command.startsWith("show") ? VisualState.animatingIn : VisualState.animatingOut);
    }, () => ({ id, open, query: open ? text : "" }));

    const hasDetails = sources.length > 0 || own.some((entry) => entry.details.length);
    const view = { sections, hasDetails, inside, query: asked.query, text, scope: chosen, tips: palette.noHints || oneSource ? null : sources, message: messageOf(sections, { query: asked.query, inside, labels }) };
    return (
        <>
            <span id={id} className={["udcommandpalette", palette.className].filter(Boolean).join(" ")} style={palette.style}>
                {!palette.noButton && (
                    <button type="button" className="udcommandpalette-open" aria-haspopup="dialog" aria-expanded={open} onClick={() => kbar.toggle()}>
                        <Icon name="search" /><span>{labels.button}</span>{!palette.noShortcut && <Keys keys={keysOf(shortcut)} />}
                    </button>
                )}
            </span>
            <KBarPortal><Dialog palette={palette} labels={labels} view={view} actions={actions} modifier={keysOf("Mod")[0]} /></KBarPortal>
        </>
    );
}

const moves = () => !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** New-UDCommandPalette. Props are the keys of the hashtable it returns. */
export default function CommandPalette(props) {
    const { locale, shortcut = "Mod+K", noShortcut, noAnimation } = props;
    const own = JSON.stringify(props.labels ?? null);
    const more = JSON.stringify(props.options ?? null);
    const labels = useMemo(() => commandpaletteLabels(locale, JSON.parse(own)), [locale, own]);
    const options = useMemo(() => ({
        animations: { enterMs: 120, exitMs: 80 },
        ...JSON.parse(more),
        ...((noAnimation || !moves()) && { animations: { enterMs: 0, exitMs: 0 } }),
        toggleShortcut: noShortcut ? NO_KEY : toKbar(shortcut)
    }), [shortcut, noShortcut, noAnimation, more]);
    return <KBarProvider options={options}><Palette palette={props} labels={labels} shortcut={shortcut} /></KBarProvider>;
}
