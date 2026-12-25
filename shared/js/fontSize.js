/**
 * The text size of an app that writes --psu-chart-font-size (or the module's own token) as a bare number, as
 * the charts take it: 14 means 14px. CSS cannot use the number, so the component gets the length; undefined
 * for every other value, which the module's stylesheet reads itself.
 * @param {Element} element
 * @param {string} token the module's own token, such as --psu-media-font-size
 */
export function numericFontSize(element, token) {
    const style = getComputedStyle(element);
    const size = style.getPropertyValue(token).trim() || style.getPropertyValue("--psu-chart-font-size").trim();
    return /^\d+(\.\d+)?$/.test(size) ? `${size}px` : undefined;
}
