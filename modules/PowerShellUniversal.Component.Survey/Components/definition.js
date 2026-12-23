import { CSS_LOADS, isYouTube, isYouTubeNoCookie } from "./address.js";
import { removeReserved } from "./reserved.js";

/*
 * The author's definition made ready for SurveyJS: pictures from addresses the form may not use are taken
 * out, so that the form can name them; guardedReact.js checks what is loaded in the end. What the
 * definition leaves open gets the module's default. Works on the parsed JSON, free of the DOM.
 */

const IMAGE_KEYS = new Set(["logo", "backgroundImage", "imageLink"]);
const CHOICE_TYPES = new Set(["dropdown", "tagbox"]);
/** What holds answers or texts by the names of rows and fields: nothing in it is a part of the form. */
const CONTENT = new Set(["defaultValue", "defaultRowValue", "defaultPanelValue", "correctAnswer", "setValue", "cells"]);
/** Keys that put a component of the app's own in the place of an option; the server names them (Read-UDSurveyNode.ps1). */
const COMPONENTS = ["itemComponent", "inputFieldComponent"];
/** Stands in for hideIfChoicesEmpty at fields with a list: a list that loads is not empty yet (lists.js). */
export const HIDE_EMPTY = "udsvHideWhenEmpty";

/** What an image key holds: an address, or one per language where SurveyJS translates it; null for anything else. */
function addressesOf(key, value) {
    if (typeof value === "string") return [value];
    if (key === "backgroundImage" || !value || typeof value !== "object" || Array.isArray(value)) return null;
    return Object.values(value).every((address) => typeof address === "string") ? Object.values(value) : null;
}

/** SurveyJS writes a background's address into CSS url() without quotes: what would end it there is encoded. */
const asCssAddress = (address) => String(address).replace(/[()'"\\\s]/g, (c) => `%${c.charCodeAt(0).toString(16).padStart(2, "0")}`);

/** SurveyJS makes some colours and sizes variables of CSS, which could load a picture. */
const isStyle = (key) => /(?:color|width|height|size)$/i.test(key);

/** Whether a text in a value, however deep, could load something. */
const canLoad = (value) => (value && typeof value === "object" ? Object.entries(value).flat().some(canLoad) : CSS_LOADS.test(String(value)));

/** The address the browser gets: SurveyJS makes a YouTube link in any spelling one to YouTube's player. */
function playerAddress(address) {
    if (!isYouTube(address) || /embed/i.test(address)) return address;
    return `https://www.youtube.com/embed/${address.split(/[=/]/).at(-1)}`;
}

function removeBlockedImages(node, { isImageAllowed, isFrameAllowed }, blocked) {
    const isAllowed = (address) => (isYouTube(address) || isYouTubeNoCookie(address) ? isFrameAllowed(address) : isImageAllowed(address));
    for (const key of Object.keys(node)) {
        if (!IMAGE_KEYS.has(key)) continue;
        const addresses = addressesOf(key, node[key]);
        const bad = addresses ? addresses.map(playerAddress).find((address) => address && !isAllowed(address)) : JSON.stringify(node[key]);
        if (bad === undefined) {
            if (key === "backgroundImage") node[key] = asCssAddress(node[key]);
            continue;
        }
        const value = node[key];
        delete node[key];
        if (value !== null) blocked.push({ field: typeof node.name === "string" && node.type ? node.name : "", address: bad });
    }
}

/** Takes out what would load something from an unexpected place: a style, or a frame for anything but YouTube. */
function removeLoading(node) {
    for (const key of Object.keys(node)) if (isStyle(key) && canLoad(node[key])) delete node[key];
    // SurveyJS then finds out itself whether it is a picture or a video
    if (node.contentMode === "youtube" && !addressesOf("imageLink", node.imageLink)?.every(isYouTube)) delete node.contentMode;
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
 * @param {{ sources: { field: string, group: string }[], labels: Record<string, string>, isImageAllowed: (address: string) => boolean, isFrameAllowed: (address: string) => boolean }} options
 * @returns {{ json: object, blocked: { field: string, address: string }[] }}
 */
export function prepareDefinition(definition, { sources, labels, isImageAllowed, isFrameAllowed }) {
    const json = structuredClone(definition);
    const blocked = [];
    const lists = new Set(sources.map((s) => `${s.group}/${s.field}`));
    const walk = (node, group) => {
        if (Array.isArray(node)) {
            node.forEach((item) => walk(item, group));
            return;
        }
        if (!node || typeof node !== "object") return;
        removeReserved(node, CONTENT);
        for (const key of COMPONENTS) delete node[key];
        removeLoading(node);
        removeBlockedImages(node, { isImageAllowed, isFrameAllowed }, blocked);
        if (typeof node.type === "string") setDefaults(node, group, (g, name) => lists.has(`${g}/${name}`), labels);
        const below = node.type === "paneldynamic" ? node.name : group;
        for (const [key, value] of Object.entries(node)) if (!CONTENT.has(key)) walk(value, below);
    };
    walk(json, "");
    return { json, blocked };
}
