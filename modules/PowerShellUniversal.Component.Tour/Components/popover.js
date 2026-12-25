/*
 * What the module adds to a window driver.js draws: the app's class and style, a place for PSU
 * components, and peace with PSU's modals.
 */
const sizeOf = (name, value) => (typeof value === "number" && !/^(opacity|zIndex|fontWeight|lineHeight|flex.*|order)$/.test(name) ? `${value}px` : String(value));

export function setStyle(element, style) {
    for (const [name, value] of Object.entries(style || {})) {
        const text = sizeOf(name, value);
        if (name.includes("-")) element.style.setProperty(name, text);
        else element.style[name] = text;
    }
}

/**
 * An open modal of PSU takes the focus back when it leaves the modal, and would do so from this window. It
 * listens on the document, so the window keeps its own focus events to itself.
 */
export function keepFocus(wrapper) {
    for (const type of ["focusin", "focusout"]) wrapper.addEventListener(type, (event) => event.stopPropagation());
}

// an answer that comes sooner needs no word
const PATIENCE = 400;

/** Says in the window's footer that the tour waits: for an element of the page, or for a script. */
function sayWaiting({ wrapper, footer }, text) {
    const status = document.createElement("span");
    status.className = "udtour-status";
    status.setAttribute("role", "status");
    footer.prepend(status);
    let timer = 0;
    // both driver.js and the tour mark a waiting window as busy
    new MutationObserver(() => {
        clearTimeout(timer);
        const isBusy = wrapper.getAttribute("aria-busy") === "true";
        if (isBusy) timer = setTimeout(() => (status.textContent = text), PATIENCE);
        else status.textContent = "";
    }).observe(wrapper, { attributes: true, attributeFilter: ["aria-busy"] });
}

/** Dresses the window; returns the element for the step's -Content, or null without one. */
export function dress(popover, { style, hasContent, waiting }) {
    const { wrapper, description, footer } = popover;
    keepFocus(wrapper);
    setStyle(wrapper, style);
    if (waiting) sayWaiting(popover, waiting);
    if (!hasContent) return null;
    const host = document.createElement("div");
    host.className = "udtour-content";
    description.after(host);
    // the text and the components describe the step together
    if (!host.isConnected) wrapper.insertBefore(host, footer);
    return host;
}

/** The classes of a window: the module's own and -ClassName. */
export const classesOf = (...names) => ["udtour", ...names].filter(Boolean).join(" ");
