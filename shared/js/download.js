/*
 * Files a component offers for download, whatever they hold. Shared by the modules that export.
 */

// Offers a file to the browser for download.
export function download(fileName, data, mime) {
    const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function safeFileName(name, fallback = "export") {
    // eslint-disable-next-line no-control-regex -- matches control characters on purpose, to remove them
    const clean = String(name || fallback).replace(/[\\/:*?"<>|\u0000-\u001F]+/g, "_").trim();
    return clean || fallback;
}
