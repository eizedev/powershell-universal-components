/*
 * Names the form leaves to JavaScript. SurveyJS keeps answers, rows and columns in plain objects under their
 * names; under one of these an object already holds something of its own. The server refuses them
 * (Test-UDSurveyReservedName.ps1); here they are left out of everything that arrives.
 */
const RESERVED = new Set(["__proto__", "constructor", "prototype"]);
/** The keys of a definition whose text becomes a name. */
const NAMING = ["name", "value", "valueName", "valuePropertyName", "keyName", "setToName", "fromName"];

/** Whether SurveyJS would make a reserved name of a value: it reads "value|text", trims a name and drops a | in it. */
export function isReserved(value) {
    if (Array.isArray(value)) return value.length === 1 && isReserved(value[0]);
    return typeof value === "string" && [value, value.split("|")[0], value.replace("|", "")].some((name) => RESERVED.has(name.trim()));
}

/** Whether an entry of a list of a definition, such as a field, a row or an option, has a reserved name. Without a value its text is the value. */
const isNamedReserved = (entry) => isReserved(entry) || (entry !== null && typeof entry === "object" && (isReserved(entry.name) || isReserved("value" in entry ? entry.value : entry.text)));

/** The entries of a list without those of a reserved name. */
export function withoutReserved(entries) {
    const kept = entries.filter((entry) => !isNamedReserved(entry));
    if (kept.length < entries.length) console.warn("New-UDSurvey leaves out what is named __proto__, constructor or prototype.");
    return kept;
}

/**
 * Takes the reserved names out of one object of a definition.
 * @param {object} node
 * @param {Set<string>} content the keys that hold answers, in which any text may stand
 */
export function removeReserved(node, content) {
    for (const key of Object.keys(node)) {
        if (content.has(key)) continue;
        // their text is a message, and they have no name
        if (key === "validators") continue;
        if (Array.isArray(node[key])) node[key] = withoutReserved(node[key]);
        else if (RESERVED.has(key) || (NAMING.includes(key) && isReserved(node[key]))) delete node[key];
    }
}

/** JSON.parse without the keys that are reserved, at any depth. */
export const parseJson = (text) => JSON.parse(text, (key, value) => (RESERVED.has(key) ? undefined : value));
