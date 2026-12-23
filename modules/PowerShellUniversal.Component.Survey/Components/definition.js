/*
 * The author's definition made ready for SurveyJS: what the module does itself is taken out, what the
 * definition leaves open gets the module's default. Works on the parsed JSON, free of the DOM.
 */

// what a definition must not do on its own: redirect, set cookies, talk to SurveyJS's service
const IGNORED = ["navigateToUrl", "navigateToUrlOnCondition", "cookieName", "surveyId", "surveyPostId", "clientId"];
const IMAGE_KEYS = new Set(["logo", "backgroundImage", "imageLink"]);
const CHOICE_TYPES = new Set(["dropdown", "tagbox"]);
/** Stands in for hideIfChoicesEmpty at fields with a list: a list that loads is not empty yet (lists.js). */
export const HIDE_EMPTY = "udsvHideWhenEmpty";

/** The first text in an image key: the address, or the address of any language. */
const addressesOf = (value) => (typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).filter((v) => typeof v === "string") : []);

function removeBlockedImages(node, isImageAllowed, blocked) {
    for (const key of Object.keys(node)) {
        if (!IMAGE_KEYS.has(key)) continue;
        const bad = addressesOf(node[key]).find((address) => address && !isImageAllowed(address));
        if (bad === undefined) continue;
        delete node[key];
        blocked.push({ field: typeof node.name === "string" && node.type ? node.name : "", address: bad });
    }
}

function setDefaults(node, group, hasList, labels) {
    if (CHOICE_TYPES.has(node.type)) node.placeholder ??= labels.select;
    if (node.type === "paneldynamic") {
        node.addPanelText ??= labels.add;
        node.removePanelText ??= labels.remove;
    }
    // an empty list is an answer, not an error
    if (node.choicesByUrl?.url) node.choicesByUrl.allowEmptyResponse = true;
    if (node.hideIfChoicesEmpty && (node.choicesByUrl?.url || hasList(group, node.name))) {
        delete node.hideIfChoicesEmpty;
        node[HIDE_EMPTY] = true;
    }
}

/**
 * @param {object} definition the parsed definition; stays unchanged
 * @param {{ sources: { field: string, group: string }[], labels: Record<string, string>, isImageAllowed: (address: string) => boolean }} options
 * @returns {{ json: object, ignored: string[], blocked: { field: string, address: string }[] }}
 */
export function prepareDefinition(definition, { sources, labels, isImageAllowed }) {
    const json = structuredClone(definition);
    const blocked = [];
    const ignored = IGNORED.filter((key) => key in json);
    for (const key of ignored) delete json[key];
    const lists = new Set(sources.map((s) => `${s.group}/${s.field}`));
    const walk = (node, group) => {
        if (Array.isArray(node)) {
            node.forEach((item) => walk(item, group));
            return;
        }
        if (!node || typeof node !== "object") return;
        removeBlockedImages(node, isImageAllowed, blocked);
        if (typeof node.type === "string") setDefaults(node, group, (g, name) => lists.has(`${g}/${name}`), labels);
        const below = node.type === "paneldynamic" ? node.name : group;
        for (const value of Object.values(node)) walk(value, below);
    };
    walk(json, "");
    return { json, ignored, blocked };
}
