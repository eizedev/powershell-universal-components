import React, { useEffect, useMemo, useState } from "react";
import { MasonryPhotoAlbum, RowsPhotoAlbum } from "react-photo-album";
import { answerStateRequests } from "../../../shared/js/elementState.js";
import { useLatest } from "../../../shared/js/useLatest.js";
import Frame from "./Frame";
import Lightbox from "./Lightbox";
import { fill, labelsOf } from "./labels.js";
import { mediaSource } from "./sources.js";
import { useImageSizes } from "./useImageSizes.js";
import { useReducedMotion } from "./useReducedMotion.js";

const GAP = 8;
// lower rows on a phone, so that two pictures still stand side by side
const rowHeight = (width) => (width < 600 ? 120 : 200);
// about one column per 240 pixels, at least two on a phone
const columnsFor = (width) => Math.max(2, Math.round(width / 240));

/** The pictures the page may load, with their place in -Images. */
function usableImages(props) {
    const list = Array.isArray(props.images) ? props.images : props.images ? [props.images] : [];
    return list.flatMap((image, index) => {
        const source = mediaSource(image.image, props.allowedUrl, document.baseURI);
        return source ? [{ ...image, index, source, small: mediaSource(image.thumbnail, props.allowedUrl, document.baseURI) || source }] : [];
    });
}

function Tile({ image, open, label, children, ...rest }) {
    return <button {...rest} type="button" className={`udmd-tile-button ${rest.className || ""}`} onClick={open} aria-label={label} title={image.title || undefined}>{children}</button>;
}

const Picture = ({ image }) => <img src={image.small} alt={image.alt || ""} loading="lazy" decoding="async" draggable="false" />;

function Grid({ images, open, nameOf }) {
    return <div className="udmd-grid">{images.map((image, i) => <Tile key={image.index} image={image} label={nameOf(image, i)} open={() => open(i)}><Picture image={image} />{image.title ? <span className="udmd-tile-title" aria-hidden="true">{image.title}</span> : null}</Tile>)}</div>;
}

/** Rows and Masonry: every picture in its own shape, placed by react-photo-album. */
function Album({ layout, images, open, nameOf }) {
    const sized = useImageSizes(images, true);
    const photos = useMemo(() => sized?.map((image) => ({ src: image.small, width: image.width, height: image.height, alt: image.alt || "", key: String(image.index), image })), [sized]);
    if (!photos) return <div className="udmd-grid" aria-busy="true">{images.map((image) => <span key={image.index} className="udmd-tile-button" />)}</div>;
    const Layout = layout === "masonry" ? MasonryPhotoAlbum : RowsPhotoAlbum;
    return (
        <Layout
            photos={photos} spacing={GAP} {...(layout === "masonry" ? { columns: columnsFor } : { targetRowHeight: rowHeight, rowConstraints: { singleRowMaxHeight: 400 } })}
            onClick={({ index }) => open(index)}
            componentsProps={{ button: ({ index }) => ({ className: "udmd-tile-button", "aria-label": nameOf(images[index], index) }), image: { loading: "lazy", draggable: false } }}
        />
    );
}

/** New-UDGallery: pictures side by side, and each one in full size after a click. */
export default function Gallery(props) {
    const [shown, setShown] = useState(-1);
    const reduced = useReducedMotion();
    const labels = labelsOf(props.locale, props.labels);
    const images = usableImages(props);
    const latest = useLatest({ images, shown });
    useEffect(() => answerStateRequests(window.UniversalDashboard, props.id, () => {
        const { images: all, shown: at } = latest.current;
        return { id: props.id, count: all.length, open: at >= 0, index: all[at]?.index ?? null, value: all[at]?.value ?? null };
    }), [props.id, latest]);

    const nameOf = (image, i) => fill(labels.open, { name: image.title || image.alt || fill(labels.position, { number: i + 1, count: images.length }) });
    const open = (i) => {
        const image = images[i];
        props.onClick?.({ id: props.id, index: image.index, value: image.value ?? null, title: image.title ?? null });
        if (props.lightbox !== false) setShown(i);
    };
    const View = props.layout === "rows" || props.layout === "masonry" ? Album : Grid;
    return (
        <Frame props={props} kind="gallery">
            {images.length ? <View layout={props.layout} images={images} open={open} nameOf={nameOf} /> : <p className="udmd-empty">{labels.noImages}</p>}
            <Lightbox images={images} index={shown} labels={labels} reduced={reduced} onClose={() => setShown(-1)} onView={setShown} />
        </Frame>
    );
}
