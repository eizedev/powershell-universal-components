import { VisualState } from "kbar";
import { HELP } from "./help.js";

/**
 * What the keys and clicks of the window do.
 * @param {object} now
 * @param {object} now.kbar kbar's query
 * @param {object} now.place usePlace.js
 * @param {{ text: string }} now.query what the reader searches
 * @param {boolean} now.free the field is empty and the reader is at the start, where ? opens the help
 * @param {(name: string) => void} now.retry asks a source again
 * @param {(entry: object, newTab?: boolean) => void} now.perform does what an entry is for
 * @param {() => void} now.reset
 */
export function useActions({ kbar, place, palette, text, query, free, retry, perform, reset }) {
    // in the help there is no text to search for in the chosen source
    const choose = (name) => place.choose(name, place.page ? "" : text);
    // the steps of the palette itself. A key of the help is only there to be read
    const steps = { cancel: place.back, retry: (entry) => retry(entry.target), source: (entry) => choose(entry.target), force: () => place.force(query.text), key: () => {} };
    const open = (entry) => (entry.page ? place.openPage(entry.page) : place.enter(entry.of ?? entry));
    return {
        reset,
        open,
        back: place.back,
        chooseSource: choose,
        help: () => place.openPage(HELP),
        // kbar asks for its field once more when Enter has already led to another page, and throws without one
        inputRef: (element) => { if (element) kbar.inputRefSetter(element); },
        /** @returns {boolean | void} false when the field keeps what it had */
        type(value) {
            if (value !== "?" || !free || palette.noHelp) return place.type(value);
            place.openPage(HELP);
            return false;
        },
        /** The keys of an entry, while the palette is closed. */
        run(entry) {
            if (!entry.hasItems) return perform(entry);
            place.enter(entry);
            return kbar.setVisualState(VisualState.animatingIn);
        },
        choose(entry, { newTab }) {
            if (entry.hasItems) return open(entry);
            if (Object.hasOwn(steps, entry.step)) return steps[entry.step](entry);
            const meant = entry.step === "confirm" ? entry.parent : entry.of ?? entry;
            perform(meant, newTab);
            if (!newTab || !meant.href || palette.closeOnNewTab) return kbar.setVisualState(VisualState.animatingOut);
            // open for the next entry, and a question is answered
            return entry.step === "confirm" ? place.back() : undefined;
        }
    };
}
