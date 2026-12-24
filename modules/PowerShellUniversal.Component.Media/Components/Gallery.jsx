import React, { useEffect, useMemo, useState } from "react";
import { MasonryPhotoAlbum, RowsPhotoAlbum } from "react-photo-album";
import { answerStateRequests } from "../../../shared/js/elementState.js";
import { useLatest } from "../../../shared/js/useLatest.js";
import Frame from "./Frame";
import Lightbox from "./Lightbox";
import { fill, labelsOf } from "./labels.js";
import Picture from "./Picture";
import { mediaSource } from "./sources.js";
import { useTokenSizes } from "./tokens.js";
import { useImageSizes } from "./useImageSizes.js";
import { useReducedMotion } from "./useReducedMotion.js";

const SIZES = { "--udmd-space-2": 8, "--udmd-row-height": 200, "--udmd-masonry-column": 240 };
// lower rows on a phone, so that two pictures still stand side by side
const rowHeight = (height) => (width) => (width < 600 ? height * 0.6 : height);
// at least two columns on a phone
const columnsFor = (column) => (width) => Math.max(2, Math.round(width / column));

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

function Grid({ images, open, nameOf }) {
    return <div className="udmd-grid">{images.map((image, i) => <Tile key={image.index} image={image} label={nameOf(image, i)} open={() => open(i)}><Picture source={image.small} alt={image.alt} missing={image.title} />{image.title ? <span className="udmd-tile-title" aria-hidden="true">{image.title}</span> : null}</Tile>)}</div>;
}

/** Rows and Masonry: every picture in its own shape, placed by react-photo-album. */
function Album({ layout, images, open, nameOf }) {
    const [root, sizes] = useTokenSizes(SIZES);
    const sized = useImageSizes(images, true);
    const photos = useMemo(() => sized?.map((image) => ({ src: image.small, width: image.width, height: image.height, alt: image.alt || "", key: String(image.index), image })), [sized]);
    if (!photos) return <div ref={root} className="udmd-grid" aria-busy="true">{images.map((image) => <span key={image.index} className="udmd-tile-button" />)}</div>;
    const Layout = layout === "masonry" ? MasonryPhotoAlbum : RowsPhotoAlbum;
    return (
        <div ref={root}><Layout
            photos={photos} spacing={sizes["--udmd-space-2"]}
            {...(layout === "masonry" ? { columns: columnsFor(sizes["--udmd-masonry-column"]) } : { targetRowHeight: rowHeight(sizes["--udmd-row-height"]), rowConstraints: { singleRowMaxHeight: 2 * sizes["--udmd-row-height"] } })}
            onClick={({ index }) => open(index)}
            componentsProps={{ button: ({ index }) => ({ className: "udmd-tile-button", "aria-label": nameOf(images[index], index) }), image: { loading: "lazy", draggable: false } }}
        /></div>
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
