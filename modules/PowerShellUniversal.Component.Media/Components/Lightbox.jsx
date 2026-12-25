import React, { useState } from "react";
import YetAnotherLightbox from "yet-another-react-lightbox";
import Captions from "yet-another-react-lightbox/plugins/captions";
import Counter from "yet-another-react-lightbox/plugins/counter";
import Download from "yet-another-react-lightbox/plugins/download";
import Fullscreen from "yet-another-react-lightbox/plugins/fullscreen";
import Rotate from "yet-another-react-lightbox/plugins/rotate";
import Slideshow from "yet-another-react-lightbox/plugins/slideshow";
import Thumbnails from "yet-another-react-lightbox/plugins/thumbnails";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import { downloadWith, fileName, lightboxLabels } from "./lightboxOptions.js";
import ToolbarHeight from "./ToolbarHeight";

// the names of -Tools, in the order of their buttons
const TOOLS = { counter: Counter, slideshow: Slideshow, rotate: Rotate, zoom: Zoom, download: Download, fullscreen: Fullscreen, thumbnails: Thumbnails };
// what one picture alone has no use for
const FOR_SEVERAL = ["counter", "slideshow", "thumbnails"];

/**
 * The pictures of a gallery in full size over the page. It stands on the page's body, outside the
 * gallery, so it carries the class with the tokens itself.
 */
export default function Lightbox({ images, index, tools, loop, interval = 5, labels, reduced, onClose, onView }) {
    const plugins = Object.keys(TOOLS).filter((name) => tools.includes(name) && (images.length > 1 || !FOR_SEVERAL.includes(name))).map((name) => TOOLS[name]);
    const [notSaved, setNotSaved] = useState(null);
    return (
        <YetAnotherLightbox
            className="udmd udmd-lightbox"
            open={index >= 0} index={Math.max(index, 0)} close={onClose} on={{ view: ({ index: i }) => { setNotSaved(null); onView(i); } }}
            slides={images.map((image) => ({ src: image.source, thumbnail: image.small, alt: image.alt || "", title: image.title, description: image.text, fileName: fileName(image, document.baseURI) }))}
            plugins={[Captions, ...plugins]}
            // without -Loop, the row of small pictures stands in its order
            carousel={{ finite: !loop }}
            slideshow={{ delay: interval * 1000 }}
            download={{ download: downloadWith((slide) => setNotSaved(slide.src)) }}
            render={{ controls: () => <div className="udmd-not-saved" role="status">{notSaved && notSaved === images[index]?.source ? labels.downloadFailed : null}</div> }}
            captions={{ showToggle: tools.includes("captions") }}
            toolbar={{ buttons: [<ToolbarHeight key="height" />, "close"] }}
            controller={{ closeOnBackdropClick: true }}
            animation={reduced ? { fade: 0, swipe: 0, navigation: 0, zoom: 0 } : undefined}
            labels={lightboxLabels(labels)}
        />
    );
}
