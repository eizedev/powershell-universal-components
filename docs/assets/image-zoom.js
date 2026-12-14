/*
 * Image zoom for the documentation site, one file without dependencies (its styles are inside).
 *
 * Every image in a page's content becomes a link to its file. A click or a tap opens the image alone
 * in a native <dialog>, as large as the window allows; turning a phone gives it the wider side, and
 * pinch zoom works on it as on the page. The close button, Escape, a click beside the image and the
 * browser's back close it, and the focus returns to the image's link. Without JavaScript the image
 * stays as it is.
 *
 * Light and dark pairs (#only-light, #only-dark): the theme hides one image of each pair, and the
 * styles below hide its link with it, so it is no Tab stop. The site's instant navigation swaps the
 * content without a reload and drops the styles from <head>: a MutationObserver links the images of
 * each new page and puts the styles back.
 */
(() => {
    if (window.__imageZoom) {
        return;
    }
    window.__imageZoom = true;

    const IMAGES = ".md-content article img";
    // images that already do something on a click, or are part of a live example or an icon
    const SKIP = "a, button, .psu-example, .twemoji, .md-button";

    const style = document.createElement("style");
    style.textContent = `
a.image-zoom { display: inline-block; max-width: 100%; cursor: zoom-in; border-radius: 0.2rem; }
a.image-zoom:focus-visible { outline: 0.15rem solid var(--md-accent-fg-color, #1976d2); outline-offset: 0.15rem; }
[data-md-color-scheme="slate"] a.image-zoom:has(> img[src$="#only-light"]),
[data-md-color-scheme="default"] a.image-zoom:has(> img[src$="#only-dark"]) { display: none; }
dialog.image-zoom { position: fixed; inset: 0; box-sizing: border-box; width: 100%; height: 100%; max-width: none; max-height: none;
    margin: 0; border: 0; background: transparent;
    padding: max(0.5rem, env(safe-area-inset-top)) max(0.5rem, env(safe-area-inset-right)) max(0.5rem, env(safe-area-inset-bottom)) max(0.5rem, env(safe-area-inset-left)); }
dialog.image-zoom[open] { display: flex; align-items: center; justify-content: center; }
dialog.image-zoom::backdrop { background: rgba(0, 0, 0, 0.94); }
dialog.image-zoom img { max-width: 100%; max-height: 100%; object-fit: contain; }
dialog.image-zoom button { position: fixed; z-index: 1; width: 2.75rem; height: 2.75rem; padding: 0; border: 0; border-radius: 50%;
    top: max(0.6rem, env(safe-area-inset-top)); right: max(0.6rem, env(safe-area-inset-right));
    background: rgba(0, 0, 0, 0.65); color: #fff; font: 1.6rem/1 system-ui, sans-serif; cursor: pointer; }
dialog.image-zoom button:focus-visible { outline: 0.15rem solid #fff; outline-offset: 0.15rem; }`;

    let dialog = null;
    let opener = null;
    // a history entry of its own while open: the browser's back closes the image, not the page
    let entry = false;
    // set while close() takes that entry back
    let leaving = false;

    function linkImages() {
        // the instant navigation removes a <style> a script added to <head>: it comes back with each page
        if (!style.isConnected) {
            document.head.append(style);
        }
        for (const img of document.querySelectorAll(IMAGES)) {
            if (img.closest(SKIP)) {
                continue;
            }
            const link = document.createElement("a");
            link.className = "image-zoom";
            const file = new URL(img.getAttribute("src"), document.baseURI);
            file.hash = "";
            link.href = file.href;
            img.replaceWith(link);
            link.append(img);
        }
    }

    function dialogElement() {
        if (dialog && dialog.isConnected) {
            return dialog;
        }
        dialog = document.createElement("dialog");
        dialog.className = "image-zoom";
        const close = document.createElement("button");
        close.type = "button";
        close.setAttribute("aria-label", "Close");
        close.textContent = "×";
        close.addEventListener("click", () => dialog.close());
        dialog.append(close, document.createElement("img"));
        // a click beside the image lands on the dialog itself
        dialog.addEventListener("click", (e) => {
            if (e.target === dialog) {
                dialog.close();
            }
        });
        dialog.addEventListener("close", () => {
            if (entry) {
                entry = false;
                leaving = true;
                history.back();
            }
            if (opener && opener.isConnected) {
                opener.focus();
            }
        });
        document.body.append(dialog);
        return dialog;
    }

    function open(link) {
        const img = link.querySelector("img");
        const box = dialogElement();
        const big = box.querySelector("img");
        big.src = link.href;
        big.alt = img.alt;
        box.setAttribute("aria-label", img.alt || "Image");
        opener = link;
        box.showModal();
        history.pushState({ imageZoom: true }, "");
        entry = true;
    }

    document.addEventListener("click", (e) => {
        const link = e.target.closest && e.target.closest("a.image-zoom");
        // a new tab or window (a modifier or the middle button) opens the file as a link does
        if (!link || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
            return;
        }
        e.preventDefault();
        open(link);
    });

    // The capturing listener runs before the site's own (instant navigation), which would load the page
    // again: the back that closes the image, or the one close() sends, stays here.
    window.addEventListener("popstate", (e) => {
        if (leaving) {
            leaving = false;
            e.stopImmediatePropagation();
        } else if (dialog && dialog.open) {
            e.stopImmediatePropagation();
            entry = false;
            dialog.close();
        }
    }, true);

    let queued = false;
    new MutationObserver(() => {
        if (!queued) {
            queued = true;
            requestAnimationFrame(() => {
                queued = false;
                linkImages();
            });
        }
    }).observe(document.body, { childList: true, subtree: true });
    linkImages();
})();
