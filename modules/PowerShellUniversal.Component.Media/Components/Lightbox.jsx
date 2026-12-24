import React from "react";
import YetAnotherLightbox from "yet-another-react-lightbox";
import Captions from "yet-another-react-lightbox/plugins/captions";
import Counter from "yet-another-react-lightbox/plugins/counter";
import Thumbnails from "yet-another-react-lightbox/plugins/thumbnails";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import { lightboxLabels } from "./lightboxOptions.js";

const ALL = [Captions, Counter, Thumbnails, Zoom];
const ONE = [Captions, Zoom];

/**
 * The pictures of a gallery in full size over the page. It stands on the page's body, outside the
 * gallery, so it carries the class with the tokens itself.
 */
export default function Lightbox({ images, index, labels, reduced, onClose, onView }) {
    return (
        <YetAnotherLightbox
            className="udmd udmd-lightbox"
            open={index >= 0} index={Math.max(index, 0)} close={onClose} on={{ view: ({ index: i }) => onView(i) }}
            slides={images.map((image) => ({ src: image.source, thumbnail: image.small, alt: image.alt || "", title: image.title, description: image.text }))}
            plugins={images.length > 1 ? ALL : ONE}
            // the row of small pictures then stands in its order
            carousel={{ finite: true }}
            controller={{ closeOnBackdropClick: true }}
            animation={reduced ? { fade: 0, swipe: 0, navigation: 0, zoom: 0 } : undefined}
            labels={lightboxLabels(labels)}
        />
    );
}
