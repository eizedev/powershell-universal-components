/** The way for a page on http: there browsers offer no navigator.clipboard. */
function copySelected(text) {
    const field = document.createElement("textarea");
    field.value = text;
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.append(field);
    field.select();
    try {
        return document.execCommand("copy");
    } catch {
        return false;
    } finally {
        field.remove();
    }
}

/**
 * Puts a text into the clipboard. In the browser and right after the key or click: a script on the server would ask too
 * late, and some browsers then want another click.
 * @param {string} text
 * @returns {Promise<boolean>} whether it worked
 */
export async function copyText(text) {
    if (!navigator.clipboard?.writeText) return copySelected(text);
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        return copySelected(text);
    }
}
