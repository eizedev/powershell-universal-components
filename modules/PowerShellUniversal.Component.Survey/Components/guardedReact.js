import * as React from "react";
import { FormContext } from "./formContext.js";

/*
 * React as survey-react-ui gets it (webpack.config.cjs). SurveyJS works out addresses in many ways (texts
 * per language, answers in them, links to YouTube, cells of a matrix, lists), but every picture, video and
 * frame reaches the page through createElement. So the form's address rule holds here, once and for the
 * final address, whatever kind of field it belongs to. definition.js only tells the author beforehand.
 */
export * from "react";

/** The attributes from which the browser loads something by itself. */
const PICTURE = ["src", "srcSet", "poster", "href", "xlinkHref"];
const LOADED = {
    img: PICTURE, input: PICTURE, video: PICTURE, audio: PICTURE, source: PICTURE, track: PICTURE, image: PICTURE, use: PICTURE, feImage: PICTURE, link: PICTURE,
    iframe: ["src", "srcDoc"], embed: ["src"], object: ["data"], script: ["src"]
};
/** In a page of its own a data: address could run scripts, so these follow the rule without the pictures in it. */
const PAGES = new Set(["iframe", "embed", "object", "script"]);

/** CSS that may load something, also with an escape in the function's name. */
const LOADS = /(?:url|image|image-set|src|cross-fade)\s*\(|\\/i;
/** The one form in which SurveyJS writes a background (definition.js encodes what would end it). */
const URL_ONLY = /^url\(([^()'"\\\s]*)\)$/;

const isSet = (value) => value !== undefined && value !== null && value !== "" && value !== false;
// a mark in the page itself, such as the icons of SurveyJS
const isInside = (value) => typeof value === "string" && value.startsWith("#");
const loads = (props, name) => isSet(props[name]) && !isInside(props[name]);
const stylesOf = (props) => Object.entries(props.style ?? {}).filter(([, value]) => typeof value === "string" && LOADS.test(value));

/** The props without what the form may not load; outside a form that is everything but pictures in the address. */
function allowedProps(element, props, form) {
    const isAllowed = form?.isAllowed ?? (() => false);
    const isImageAllowed = form?.isImageAllowed ?? (() => false);
    const rule = PAGES.has(element) ? isAllowed : isImageAllowed;
    const kept = { ...props };
    for (const name of LOADED[element] ?? []) {
        if (!loads(props, name)) continue;
        // the text that was checked is the text that is used
        const address = String(props[name]);
        // both hold more than one plain address
        kept[name] = name !== "srcDoc" && name !== "srcSet" && rule(address) ? address : undefined;
    }
    const styles = stylesOf(props);
    if (styles.length) {
        kept.style = { ...props.style };
        for (const [name, value] of styles) {
            const address = URL_ONLY.exec(value)?.[1];
            if (address === undefined || !isImageAllowed(address)) delete kept.style[name];
        }
    }
    return kept;
}

const Guarded = React.forwardRef(function Guarded({ element, given, content }, ref) {
    const form = React.useContext(FormContext);
    return React.createElement(element, { ...allowedProps(element, given, form), ref }, ...content);
});

export function createElement(element, props, ...content) {
    const isGuarded = typeof element === "string" && props && (LOADED[element]?.some((name) => loads(props, name)) || stylesOf(props).length);
    if (!isGuarded) return React.createElement(element, props, ...content);
    const { key, ref, ...given } = props;
    return React.createElement(Guarded, { key, ref, element, given, content });
}
