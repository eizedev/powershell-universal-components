import React, { useEffect, useMemo, useState } from "react";
import { ColumnsPhotoAlbum, MasonryPhotoAlbum, RowsPhotoAlbum } from "react-photo-album";
import { answerStateRequests } from "../../../shared/js/elementState.js";
import { createHandOver } from "../../../shared/js/handOver.js";
import { useLatest } from "../../../shared/js/useLatest.js";
import Frame from "./Frame";
import Lightbox from "./Lightbox";
import { fill, labelsOf } from "./labels.js";
import { listOf } from "./listOf.js";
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

// PSU remounts the component on a light/dark switch and when a modal opens: the picture in full size stays
const handOver = createHandOver();

/** The pictures the page may load, with their place in -Images. */
function usableImages(props) {
    return listOf(props.images).flatMap((image, index) => {
        const source = mediaSource(image.image, props.allowedUrl, document.baseURI);
        return source ? [{ ...image, index, source, small: mediaSource(image.thumbnail, props.allowedUrl, document.baseURI) || source }] : [];
    });
}

/** A picture is a button only when a click does something. */
function Tile({ image, open, label, children }) {
    if (!open) return <span className="udmd-tile-button" title={image.title || undefined}>{children}</span>;
    return <button type="button" className="udmd-tile-button" onClick={open} aria-label={label} title={image.title || undefined}>{children}</button>;
}

const TileTitle = ({ image }) => (image.title ? <span className="udmd-tile-title" aria-hidden="true">{image.title}</span> : null);

function Grid({ images, open, nameOf, note }) {
    return <div className="udmd-grid">{images.map((image, i) => <Tile key={image.index} image={image} label={nameOf(image, i)} open={open && (() => open(i))}><Picture source={image.small} alt={image.alt} title={image.title} note={note} /><TileTitle image={image} /></Tile>)}</div>;
}

const ALBUMS = { rows: RowsPhotoAlbum, columns: ColumnsPhotoAlbum, masonry: MasonryPhotoAlbum };

/** Rows, Columns and Masonry: every picture in its own shape, placed by react-photo-album. */
function Album({ layout, images, open, nameOf, note }) {
    const [root, sizes] = useTokenSizes(SIZES);
    const sized = useImageSizes(images, true);
    const photos = useMemo(() => sized?.map((image) => ({ src: image.small, width: image.width, height: image.height, alt: image.alt || "", key: String(image.index), image })), [sized]);
    if (!photos) return <div ref={root} className="udmd-grid" aria-busy="true">{images.map((image) => <span key={image.index} className="udmd-tile-button" />)}</div>;
    const Layout = ALBUMS[layout];
    return (
        <div ref={root}><Layout
            photos={photos} spacing={sizes["--udmd-space-2"]}
            {...(layout !== "rows" ? { columns: columnsFor(sizes["--udmd-masonry-column"]) } : { targetRowHeight: rowHeight(sizes["--udmd-row-height"]), rowConstraints: { singleRowMaxHeight: 2 * sizes["--udmd-row-height"] } })}
            onClick={open && (({ index }) => open(index))}
            componentsProps={{ wrapper: { className: "udmd-tile-button" }, button: ({ index }) => ({ className: "udmd-tile-button", "aria-label": nameOf(images[index], index) }) }}
            render={{
                image: ({ className, style }, { photo }) => <Picture className={className} style={{ ...style, aspectRatio: `${photo.width} / ${photo.height}` }} source={photo.src} alt={photo.alt} title={photo.image.title} note={note} />,
                extras: (_, { photo }) => <TileTitle image={photo.image} />
            }}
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

    useEffect(() => {
        const kept = handOver.take(props.id);
        if (kept !== null) queueMicrotask(() => setShown(kept));
        const keep = () => handOver.give(props.id, latest.current.shown < 0 ? null : latest.current.shown);
        return keep;
    }, [props.id, latest]);

    const enlarge = props.lightbox !== false;
    const nameOf = (image, i) => {
        const name = [...new Set([image.title, image.alt])].filter(Boolean).join(", ") || fill(labels.position, { number: i + 1, count: images.length });
        return enlarge ? fill(labels.open, { name }) : name;
    };
    const open = (i) => {
        const image = images[i];
        props.onClick?.({ id: props.id, index: image.index, value: image.value ?? null, title: image.title ?? null });
        if (enlarge) setShown(i);
    };
    const View = ALBUMS[props.layout] ? Album : Grid;
    return (
        <Frame props={props} kind="gallery">
            {images.length ? <div className={enlarge ? "udmd-zoom" : undefined}><View layout={props.layout} images={images} open={enlarge || props.onClick ? open : undefined} nameOf={nameOf} note={labels.blocked} /></div> : <p className="udmd-empty">{labels.noImages}</p>}
            <Lightbox images={images} index={shown} tools={listOf(props.tools)} loop={props.loop} interval={props.interval} labels={labels} reduced={reduced} onClose={() => setShown(-1)} onView={setShown} />
        </Frame>
    );
}
