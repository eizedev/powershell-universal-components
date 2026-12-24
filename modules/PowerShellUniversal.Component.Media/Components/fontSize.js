/**
 * The text size of an app that writes --psu-chart-font-size (or --psu-media-font-size) as a bare number, as
 * the charts take it: 14 means 14px. CSS cannot use the number, so the component gets the length; undefined
 * for every other value, which media.css reads itself.
 */
export function numericFontSize(element) {
    const style = getComputedStyle(element);
    const size = style.getPropertyValue("--psu-media-font-size").trim() || style.getPropertyValue("--psu-chart-font-size").trim();
    return /^\d+(\.\d+)?$/.test(size) ? `${size}px` : undefined;
}
