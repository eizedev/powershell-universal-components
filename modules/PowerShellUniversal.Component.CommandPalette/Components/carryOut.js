import { callEndpoint, partsOf } from "../../../shared/js/endpointAnswer.js";
import { fill } from "../../../shared/js/labels.js";
import { addressOf, linkOf, openPage } from "../../../shared/js/pages.js";
import { copyText } from "./copy.js";

const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** PSU shows a message as HTML, and the text an entry copies can come from anywhere. */
const say = (text) => window.UniversalDashboard?.toaster?.show?.({ message: text.replace(/[&<>"']/g, (sign) => ENTITIES[sign]) });

/** Does what an entry is for: opens its address, copies its text or runs its script. */
export async function carryOut(entry, { palette, labels }, newTab) {
    const link = linkOf(entry.href);
    if (link?.page && !newTab) return openPage(link.page);
    if (link) return window.open(link.page ? addressOf(link.page) : link.address, "_blank", "noopener");
    if (entry.copy) return say(fill(await copyText(entry.copy) ? labels.copied : labels.copyFailed, { text: entry.copy }));
    if (entry.script) return callEndpoint(palette[entry.script], {});
    if (!entry.run) return null;
    const answer = await callEndpoint(palette.onRun, { source: entry.source.slice("found/".length), run: entry.run });
    if (partsOf(answer).includes("expired")) say(labels.expired);
    return answer;
}
