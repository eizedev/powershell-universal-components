import { givenLinks, keyOf, relinked } from "./given.js";
import { closesCircle } from "./links.js";
import { linkId, linkPayload } from "./tasks.js";

// SVAR's actions → what `change` of -OnLinkChange says
const LINK_CHANGE = { "add-link": "add", "update-link": "update", "delete-link": "delete" };

/** What a reader changes about dependencies (planEdits.js), by a drag, the form or a key. @returns {(svar: object) => void} listens to SVAR */
export function linkEdits({ latest, api, task, read, remember, quiet, can, allowed, step, derive, regive, quietly }) {
    const reportLink = (change, id) => {
        const svar = api().getState().links.map((l) => l).find((l) => l.id === id) ?? null;
        const was = read().links.find((l) => l.id === id) ?? null;
        if (!svar && !was) return;
        regive((given) => relinked(given, was, svar));
        const { before, now } = remember();
        const link = svar ? now.links.find((l) => keyOf(l) === keyOf(svar)) : was;
        // another type can make it one that is there already: one line for both
        if (link.id !== id) quietly("delete-link", { id });
        step({ handler: "onLinkChange", payload: { change, ...linkPayload(svar ?? was) }, message: latest.current.text("linkFailed"), before });
        derive();
        latest.current.changed(task);
    };

    const newLink = ({ link }) => {
        if (quiet()) return true;
        const { links } = read();
        if (links.some((l) => l.source === link.source && l.target === link.target && l.type === link.type)) return false;
        // also through a phase nobody opened
        const circle = closesCircle(givenLinks(read().given), link.source, link.target);
        if (circle) latest.current.say(latest.current.text("linkCircle"));
        if (circle) return false;
        // an id that lasts: the one the module gives a dependency without its own
        link.id = linkId(link, new Set(links.map((l) => l.id)));
        return true;
    };

    return (svar) => {
        for (const action of Object.keys(LINK_CHANGE)) svar.intercept(action, () => quiet() || (can("onLinkChange") && allowed()));
        svar.intercept("add-link", newLink);
        for (const [action, change] of Object.entries(LINK_CHANGE)) svar.on(action, (e) => { if (!quiet()) reportLink(change, e.id); });
    };
}
