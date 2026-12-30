/** Values of tour.css that driver.js takes as options, read where the component stands. */
export function readTokens(element, names) {
    const style = getComputedStyle(element);
    return Object.fromEntries(Object.entries(names).map(([key, name]) => [key, style.getPropertyValue(name).trim()]));
}

const number = (text) => (Number.isFinite(Number.parseFloat(text)) ? Number.parseFloat(text) : undefined);
const without = (values) => Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined && value !== null && value !== ""));

/** The overlay and the space around the element: a parameter wins, then the app's token. */
export function stageOf(element, props) {
    const token = readTokens(element, { color: "--udtour-overlay", opacity: "--udtour-overlay-opacity", padding: "--udtour-stage-padding", radius: "--udtour-stage-radius", offset: "--udtour-offset", duration: "--udtour-duration" });
    return without({
        overlayColor: props.overlayColor ?? token.color,
        overlayOpacity: props.overlayOpacity ?? number(token.opacity),
        stagePadding: props.stagePadding ?? number(token.padding),
        stageRadius: props.stageRadius ?? number(token.radius),
        popoverOffset: props.popoverOffset ?? number(token.offset),
        duration: props.duration ?? number(token.duration)
    });
}
