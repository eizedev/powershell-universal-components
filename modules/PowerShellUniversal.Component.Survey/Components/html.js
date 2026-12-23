import DOMPurify from "dompurify";

/*
 * HTML in a definition: formatting, links and pictures stay; scripts, handlers, forms, inputs and styles
 * go. Answers are filled in as text, never as markup and never into an address.
 */
const OPTIONS = {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ["form", "input", "button", "select", "option", "optgroup", "textarea", "label", "fieldset", "legend", "datalist", "output", "style", "dialog", "audio", "source", "track", "map", "area", "picture"],
    FORBID_ATTR: ["style", "id", "name", "class", "srcset", "ping", "background", "action", "formaction", "popover", "popovertarget", "tabindex", "autofocus", "usemap"],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
    RETURN_DOM_FRAGMENT: true
};
// links may lead to a mail or phone program; everything else follows the address rule
const MAIL_OR_PHONE = /^(?:mailto|tel):/i;

function checkAddresses(element, rules) {
    const href = element.getAttribute("href");
    if (href !== null && !(MAIL_OR_PHONE.test(href) || rules.isAllowed(href)) || href?.includes("{")) element.removeAttribute("href");
    else if (href !== null) {
        element.setAttribute("target", "_blank");
        element.setAttribute("rel", "noopener noreferrer");
    }
    for (const name of ["src", "poster", "cite"]) {
        const address = element.getAttribute(name);
        if (address !== null && !rules.isImageAllowed(address)) element.removeAttribute(name);
    }
}

/**
 * @param {string} html the definition's HTML with its {placeholders}
 * @param {(text: string) => string} fillIn replaces the {placeholders} of a text with answers
 * @param {{ isAllowed: (address: string) => boolean, isImageAllowed: (address: string) => boolean }} rules
 * @returns {string} safe HTML in which SurveyJS finds no placeholder any more
 */
export function safeHtml(html, fillIn, rules) {
    // a document without a window: in the page's own a picture would load before its address is checked
    const box = document.implementation.createHTMLDocument("").createElement("div");
    box.append(DOMPurify.sanitize(String(html ?? ""), OPTIONS));
    for (const element of box.querySelectorAll("*")) checkAddresses(element, rules);
    const texts = box.ownerDocument.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) texts.currentNode.data = fillIn(texts.currentNode.data);
    // an answer may hold braces of its own: SurveyJS would read them as a placeholder
    return box.innerHTML.replaceAll("{", "&#123;");
}
