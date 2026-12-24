/*
 * The media module's components for charts.jsx, a chunk of its own. As in PSU (Components/index.js), its
 * stylesheets go into the page; here as text, which charts.jsx puts next to the component.
 *
 * PSU gives a component `render`, which draws the components in its -Content. mediaRender does that here for
 * the module's own ones; everything else PSU draws itself is left out, but for its Paper, the card.
 */
import React from "react";
import swiper from "swiper/css";
import cards from "swiper/css/effect-cards";
import coverflow from "swiper/css/effect-coverflow";
import thumbs from "swiper/css/thumbs";
import rows from "react-photo-album/rows.css";
import masonry from "react-photo-album/masonry.css";
import lightbox from "yet-another-react-lightbox/styles.css";
import captions from "yet-another-react-lightbox/plugins/captions.css";
import counter from "yet-another-react-lightbox/plugins/counter.css";
import thumbnails from "yet-another-react-lightbox/plugins/thumbnails.css";
import player from "@videojs/html/video/skin.css";
import media from "../../../modules/PowerShellUniversal.Component.Media/Components/media.css";
import Carousel from "../../../modules/PowerShellUniversal.Component.Media/Components/Carousel.jsx";
import Gallery from "../../../modules/PowerShellUniversal.Component.Media/Components/Gallery.jsx";
import ImageCompare from "../../../modules/PowerShellUniversal.Component.Media/Components/ImageCompare.jsx";
import NumberGroup from "../../../modules/PowerShellUniversal.Component.Media/Components/NumberGroup.jsx";
import NumberTile from "../../../modules/PowerShellUniversal.Component.Media/Components/NumberTile.jsx";
import Video from "../../../modules/PowerShellUniversal.Component.Media/Components/Video.jsx";

export const pageStyles = [swiper, cards, coverflow, thumbs, rows, masonry, lightbox, captions, counter, thumbnails, player, media];

export const components = { "ud-carousel": Carousel, "ud-gallery": Gallery, "ud-image-compare": ImageCompare, "ud-number": NumberTile, "ud-number-group": NumberGroup, "ud-media-video": Video };

/** What PSU passes as `render`; withEvents turns the markers of a component's events into functions. */
export function mediaRender(withEvents) {
    return function render(content) {
        if (Array.isArray(content)) return content.map((item, i) => <React.Fragment key={item?.id ?? i}>{render(item)}</React.Fragment>);
        if (content?.type === "mu-paper") return <div className={`${content.className} udmd-paper-plain`}>{content.children}</div>;
        const Component = components[content?.type];
        return Component ? <Component {...withEvents(content)} render={render} /> : null;
    };
}
