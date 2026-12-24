import React, { useState } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import Controls from "./Controls";
import Frame from "./Frame";
import Slide from "./Slide";
import { autoPlayDelay, carouselOptions, isWide, slideIndex, THUMBNAILS } from "./carouselOptions.js";
import { fill, labelsOf } from "./labels.js";
import { mediaSource } from "./sources.js";
import { useTokenSizes } from "./tokens.js";
import { useCarousel } from "./useCarousel.js";
import { useReducedMotion } from "./useReducedMotion.js";

// the space between two slides
const GAP = { "--udmd-space-4": 16 };

const listOf = (slides) => (Array.isArray(slides) ? slides : slides ? [slides] : []);

/** The arrow keys turn the slides while the carousel has the focus, but not while the reader types in one. */
function onArrowKey(event, step) {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!by || event.defaultPrevented || event.target.closest("input, textarea, select, [contenteditable], [role=slider], [role=tablist], [role=listbox], [role=grid]")) return;
    event.preventDefault();
    step(by);
}

// PSU draws some of its fields without a form element
const CONTROLS = "a, button, input, textarea, select, label, [contenteditable], [role=button], [role=combobox], [role=slider], [role=tab], [role=option]";

/** What makes a slide a target for the mouse and the Enter key; what stands in it keeps its own clicks. */
const clickable = (act) => ({
    className: "udmd-clickable",
    tabIndex: 0,
    onClick: (e) => { if (!e.target.closest(CONTROLS)) act(); },
    onKeyDown: (e) => { if (e.key === "Enter" && e.target === e.currentTarget) act(); }
});

function Thumbnails({ slides, props, onSwiper }) {
    return (
        <Swiper {...THUMBNAILS} className="udmd-thumbnails" onSwiper={onSwiper}>
            {slides.map((slide, i) => {
                const source = mediaSource(slide.thumbnail || slide.image, props.allowedUrl, document.baseURI);
                return <SwiperSlide key={slide.id ?? i} className="udmd-thumbnail">{source ? <img src={source} alt="" loading="lazy" draggable="false" /> : <span>{slide.title || i + 1}</span>}</SwiperSlide>;
            })}
        </Swiper>
    );
}

/** New-UDCarousel: slides of pictures or PSU components, drawn by Swiper. */
export default function Carousel(props) {
    const slides = listOf(props.slides);
    const labels = labelsOf(props.locale, props.labels);
    const reduced = useReducedMotion();
    const [root, sizes] = useTokenSizes(GAP);
    const options = carouselOptions(props, { reduced, gap: sizes["--udmd-space-4"] });
    const delay = autoPlayDelay(props.autoPlay, reduced);
    const carousel = useCarousel(props, slides, delay);
    const [thumbs, setThumbs] = useState(null);
    const type = props.carouselType || "slides";
    if (!slides.length) return <Frame props={props} kind="carousel"><p className="udmd-empty">{labels.empty}</p></Frame>;

    const click = (slide, index) => props.onClick?.({ id: props.id, index, value: slide.value ?? null, title: slide.title ?? null });
    const controls = props.controls || "below";
    return (
        <Frame props={props} kind="carousel" flush={isWide(type)}>
            <section
                ref={root}
                className={`udmd-stage udmd-type-${type} udmd-controls-${controls}${props.height ? " udmd-fixed" : ""}`}
                style={props.height ? { "--udmd-height": props.height } : undefined}
                aria-roledescription="carousel" aria-label={props.label || labels.carousel}
                onKeyDown={(e) => onArrowKey(e, carousel.step)} {...carousel.watch}
                // without a button in it, the arrow keys need a place to begin
                tabIndex={controls === "none" ? 0 : undefined}
            >
                <Swiper {...options} {...carousel.handlers} initialSlide={slideIndex(props.index, slides.length)} thumbs={{ swiper: thumbs && !thumbs.destroyed ? thumbs : null }}>
                    {slides.map((slide, i) => (
                        <SwiperSlide key={slide.id ?? i} role="group" aria-roledescription="slide" aria-label={fill(labels.slide, { number: i + 1, count: slides.length })} {...(props.onClick ? clickable(() => click(slide, i)) : {})}>
                            <Slide slide={slide} props={props} labels={labels} eager={i === carousel.index} />
                        </SwiperSlide>
                    ))}
                </Swiper>
                {carousel.positions < 2 || (controls === "none" && !delay) ? null : <Controls only={controls === "none" ? "pause" : null} carousel={carousel} labels={labels} count={slides.length} dots={type !== "thumbnails"} loop={props.loop} autoplay={delay > 0} />}
            </section>
            {type === "thumbnails" ? <Thumbnails slides={slides} props={props} onSwiper={setThumbs} /> : null}
        </Frame>
    );
}
