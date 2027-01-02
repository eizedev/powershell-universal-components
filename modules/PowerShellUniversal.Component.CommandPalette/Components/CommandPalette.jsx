import React, { useCallback, useEffect, useMemo, useRef } from "react";
import { KBarPortal, KBarProvider, useKBar, useMatches, VisualState } from "kbar";
import { useLatest } from "../../../shared/js/useLatest.js";
import { carryOut } from "./carryOut.js";
import { Dialog } from "./Dialog";
import { helpFor, helpParts, helpSections, pageTitle } from "./help.js";
import { commandpaletteLabels } from "./labels.js";
import { isShort, readQuery, wantedOf } from "./query.js";
import { Icon, Keys } from "./Row";
import { keysOf, NO_KEY, toKbar } from "./shortcut.js";
import { useActions } from "./useActions.js";
import { useCommands } from "./useCommands.js";
import { useEntries } from "./useEntries.js";
import { usePlace } from "./usePlace.js";
import { leadsHere, useRecent } from "./useRecent.js";
import { useShortcuts } from "./useShortcuts.js";
import { useSources } from "./useSources.js";
import { barOf, messageOf, placesOf, sectionsFor } from "./view.js";

const NONE = [];
/** After so many characters a search starts by itself. */
const MIN_LENGTH = 3;

/** What starts a search. The one source of -OnSearch has no prefix, so with -PrefixOnly it waits for Enter. */
const startOf = ({ prefixOnly, oneSource }, minimum) => (oneSource && prefixOnly ? { minimum: Infinity, prefixOnly: false } : { minimum, prefixOnly: Boolean(prefixOnly) });

/** The entries a search found, for the list and, with their own entries, for kbar. */
function useFound(groups, labels, perform) {
    const items = useMemo(() => groups.flatMap((group) => group.items.map((item) => ({ item, source: `found/${group.name}` }))), [groups]);
    return useEntries(items, labels, perform);
}

/** What the reader used last, as entries, and the function that keeps one more. */
function useRecentEntries({ id, user, max, own, sources, labels, perform }) {
    const closed = useMemo(() => sources.filter((source) => source.restricted).map((source) => source.name), [sources]);
    const [kept, keep] = useRecent({ id, user, max, entries: own, closed });
    const names = sources.map((source) => source.name).join("\n");
    // a hit from a source the reader may not search any more is gone
    const found = useEntries(useMemo(() => kept.filter((one) => one.found && names.split("\n").includes(one.source)).map((one) => ({ item: one.found, source: "recent" })), [kept, names]), labels, perform);
    const recent = kept
        .map((one) => (one.id ? own.find((entry) => entry.id === one.id) : found.find((entry) => entry.item === one.found)))
        .filter((entry) => entry && !leadsHere(entry))
        .slice(0, max);
    return [recent, keep];
}

/** What stands below the empty field: the sources to choose, or what the chosen one finds. */
function tipsOf({ palette, sources, query, chosen, text, elsewhere }) {
    if (palette.noHints || elsewhere || query.text) return null;
    if (!query.scope) return palette.oneSource || !sources.length ? null : { sources };
    const { description, examples, prefix } = sources.find((source) => source.name === query.scope) ?? {};
    const list = [examples ?? NONE].flat().filter(Boolean).map(String);
    return description || list.length ? { description, examples: list, start: chosen || !text ? "" : `${prefix}:` } : null;
}

/** The list of a page of the help, or what was found. */
function listOf({ palette, sources, labels, asked, inside, page, text, parts, groups, found, recent, matches }) {
    if (page) return helpSections({ parts, page, text, size: palette.helpGroupSize ?? 8, labels });
    const { query, prefixOnly } = asked;
    return sectionsFor({
        results: matches,
        inside,
        query,
        recent,
        groups,
        places: placesOf(palette),
        found: (name) => found.filter((entry) => !entry.parent && entry.source === `found/${name}`),
        offered: inside || !query.text ? NONE : sources.filter((source) => prefixOnly || source.prefixOnly),
        help: query.scope ? NONE : helpFor(query.text, parts, labels),
        short: isShort(asked),
        few: query.text.length < (palette.minSearchLength ?? MIN_LENGTH),
        order: palette.sectionOrder ? [palette.sectionOrder].flat() : NONE,
        labels
    });
}

/** What the window shows. */
function viewOf(shown) {
    const { palette, sources, labels, asked, inside, page, chosen, text, parts } = shown;
    const elsewhere = Boolean(inside || page);
    const groups = palette.oneSource ? shown.groups.map((group) => ({ ...group, heading: labels.found, failed: labels.searchFailed })) : shown.groups;
    const sections = listOf({ ...shown, groups });
    // one source alone says it in its heading and in the message of the window
    const bar = elsewhere || groups.length < 2 ? NONE : barOf(groups, sections, placesOf(palette), labels);
    const searching = !elsewhere && groups.some((group) => group.state === "searching");
    return {
        sections, bar, searching,
        query: page ? { text, scope: null } : asked.query,
        // what the button back leads out of
        where: inside?.text ?? (page ? pageTitle(parts, page, labels) : chosen),
        level: inside?.id ?? (page ? `help/${page}` : chosen ? `in/${chosen}` : ""),
        tips: tipsOf({ palette, sources, query: asked.query, chosen, text, elsewhere }),
        hasHelp: !palette.noHelp,
        // the help is read, not counted
        message: page && sections.length ? "" : messageOf(sections, { query: asked.query, inside: elsewhere, searching, labels })
    };
}

function Palette({ palette, labels, shortcut }) {
    const { id, user = "", noRecent, minSearchLength = MIN_LENGTH } = palette;
    const sources = palette.sources ?? NONE;
    const maxRecent = noRecent ? 0 : palette.maxRecent ?? 5;
    const { query: kbar, open, text, root, actions: known } = useKBar((state) => ({
        open: state.visualState === VisualState.showing || state.visualState === VisualState.animatingIn,
        text: state.searchQuery,
        root: state.currentRootActionId ?? null,
        actions: state.actions
    }));
    const place = usePlace(kbar, { open, text, root });
    const { chosen, page, forced } = place;
    // a page of the help lies above the entry it was opened in
    const inside = root && !page ? known[root]?.entry ?? null : null;

    // the next opening starts with an empty field. Not at the opening itself: an entry's shortcut opens inside that entry
    const reset = useCallback(() => { kbar.setSearch(""); kbar.setCurrentRootAction(null); }, [kbar]);

    const latestRef = useLatest({ palette, labels });
    const keeperRef = useRef(null);
    const perform = useCallback((entry, newTab = false) => {
        keeperRef.current(entry);
        carryOut(entry, latestRef.current, newTab);
    }, [latestRef]);

    const own = useEntries(useMemo(() => (palette.items ?? NONE).map((item) => ({ item, source: "item" })), [palette.items]), labels, perform);
    const [recent, keep] = useRecentEntries({ id, user, max: maxRecent, own, sources, labels, perform });
    useEffect(() => { keeperRef.current = keep; }, [keep]);

    const asked = { sources, query: readQuery(text, sources, chosen), ...startOf(palette, minSearchLength), forced };
    const { groups, retry } = useSources({ palette, sources, wanted: open ? wantedOf(asked) : {}, paused: Boolean(inside || page) });
    const found = useFound(groups, labels, perform);
    const { results, rootActionId } = useMatches();

    const hasDetails = sources.length > 0 || own.some((entry) => entry.details.length);
    const parts = useMemo(() => (palette.noHelp ? NONE : helpParts({ palette, sources, own, hasDetails, labels })), [palette, sources, own, hasDetails, labels]);
    const actions = useActions({ kbar, place, palette, text, query: asked.query, retry, perform, reset });
    useShortcuts(own, open, palette.shortcutDelay ?? 400, actions.run);

    useCommands(id, (command, search) => {
        // a search goes over everything, also when the reader is somewhere in the palette
        if (search) {
            place.clear();
            kbar.setCurrentRootAction(null);
            kbar.setSearch(String(search));
        }
        kbar.setVisualState(command.startsWith("show") ? VisualState.animatingIn : VisualState.animatingOut);
    }, () => ({ id, open, query: open ? text : "" }));

    const matches = (rootActionId ?? null) === root ? results : NONE;
    const view = viewOf({ palette, sources, labels, asked, inside, page, chosen, text, parts, groups, found, recent, matches });
    return (
        <>
            <span id={id} className={["udcommandpalette", palette.className].filter(Boolean).join(" ")} style={palette.style}>
                {!palette.noButton && (
                    <button type="button" className="udcommandpalette-open" aria-haspopup="dialog" aria-expanded={open} onClick={() => kbar.toggle()}>
                        <Icon name="search" /><span>{labels.button}</span>{!palette.noShortcut && <Keys keys={keysOf(shortcut)} />}
                    </button>
                )}
            </span>
            <KBarPortal><Dialog palette={palette} labels={labels} view={{ ...view, text, inside, hasDetails, cameFrom: place.cameFrom }} actions={actions} modifier={keysOf("Mod")[0]} /></KBarPortal>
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
