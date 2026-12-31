import React, { useState } from "react";
import { Swiper, SwiperSlide, useSwiperSlide } from "swiper/react";
import Controls from "./Controls";
import Frame from "./Frame";
import Picture from "./Picture";
import Slide from "./Slide";
import { autoPlayDelay, carouselOptions, FIELDS, isWide, OWN_POINTER, slideIndex, THUMBNAILS } from "./carouselOptions.js";
import { fill, labelsOf } from "./labels.js";
import { listOf } from "./listOf.js";
import { mediaSource } from "./sources.js";
import { useTokenSizes } from "./tokens.js";
import { useCarousel } from "./useCarousel.js";
import { useReducedMotion } from "./useReducedMotion.js";

// the space between two slides
const GAP = { "--udmd-space-4": 16 };

/** The arrow keys turn the slides while the carousel has the focus, but not while the reader types in one. */
function onArrowKey(event, step) {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!by || event.defaultPrevented || event.target.closest(`${FIELDS}, [role=tablist], [role=listbox], [role=grid]`)) return;
    event.preventDefault();
    step(by);
}

/** Whether an element can still scroll that way: in the direction of the larger distance, and sideways with Shift. */
function canScroll(element, { deltaX, deltaY, shiftKey }) {
    const { overflowX, overflowY } = getComputedStyle(element);
    const [delta, overflow, at, most] = shiftKey || Math.abs(deltaX) > Math.abs(deltaY)
        ? [deltaX || deltaY, overflowX, element.scrollLeft, element.scrollWidth - element.clientWidth]
        : [deltaY, overflowY, element.scrollTop, element.scrollHeight - element.clientHeight];
    return /auto|scroll/.test(overflow) && (delta < 0 ? at : most - at) >= 1;
}

/** With -MouseWheel, a part of a slide that can still scroll that way does so before the slide turns. */
function onWheel(event) {
    for (let at = event.target; at && at !== event.currentTarget; at = at.parentElement) {
        if (canScroll(at, event)) return event.stopPropagation();
    }
}

const CONTROLS = `${OWN_POINTER}, .udmd-video, a, button, label, [role=button], [role=tab], [role=option]`;

/**
 * What makes a slide a target for the mouse; what stands in it keeps its own clicks, also a list that PSU
 * opens over the page. The keyboard and a screen reader get a button of their own in the slide.
 */
const clickable = (act) => ({
    className: "udmd-clickable",
    onClick: (e) => { if (e.currentTarget.contains(e.target) && !e.target.closest(CONTROLS)) act(); }
});

/**
 * The row does not scroll by itself (media.css), so Swiper brings the small picture that has the focus into view.
 * With a new size, the row takes its own measures and the carousel turns it back to the slide on show, in either
 * order: so both call this.
 */
function showFocused(row) {
    if (!row || row.destroyed) return;
    const at = row.slides.findIndex((slide) => slide.querySelector(":focus-visible"));
    if (at >= 0 && !row.slides[at].classList.contains("swiper-slide-fully-visible")) row.slideTo(at);
}

function Thumbnails({ slides, props, labels, carousel, swiper, onSwiper }) {
    return (
        <Swiper {...THUMBNAILS} className="udmd-thumbnails" onSwiper={onSwiper} onResize={showFocused} onUpdate={showFocused}>
            {slides.map((slide, i) => {
                const source = mediaSource(slide.thumbnail || slide.image, props.allowedUrl, document.baseURI);
                return <SwiperSlide key={slide.id ?? i} className="udmd-thumbnail">
                    <button type="button" aria-label={fill(labels.goTo, { number: i + 1 })} aria-current={i === carousel.index ? "true" : undefined} onFocus={() => showFocused(swiper)} onClick={() => carousel.go(i)}><Picture source={source} note={slide.title || i + 1} /></button>
                </SwiperSlide>;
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
    const options = carouselOptions(props, { reduced, gap: sizes["--udmd-space-4"], nested: Boolean(useSwiperSlide()) });
    const delay = autoPlayDelay(props.autoPlay, reduced);
    const carousel = useCarousel(props, slides, delay);
    const [thumbs, setThumbs] = useState(null);
    const type = props.carouselType || "slides";
    if (!slides.length) return <Frame props={props} kind="carousel"><p className="udmd-empty">{labels.empty}</p></Frame>;

    const pausable = delay > 0 && !props.noPauseButton;
    const click = (slide, index) => props.onClick?.({ id: props.id, index, value: slide.value ?? null, title: slide.title ?? null });
    // over slides side by side, the arrows would lie on what a reader wants to read
    const controls = props.controls === "over" && !isWide(type) ? "below" : props.controls || "below";
    return (
        <Frame props={props} kind="carousel" flush={isWide(type)}>
            <section
                ref={root}
                className={`udmd-stage udmd-type-${type} udmd-controls-${controls}${props.height ? " udmd-fixed" : ""}`}
                style={props.height ? { "--udmd-height": props.height } : undefined}
                aria-roledescription={labels.carousel} aria-label={props.label || labels.carousel}
                onKeyDown={(e) => onArrowKey(e, carousel.step)} onWheelCapture={props.mouseWheel ? onWheel : undefined} {...carousel.watch}
                // without a button in it, the arrow keys need a place to begin
                tabIndex={controls === "none" ? 0 : undefined}
            >
                <Swiper
                    {...options} {...carousel.handlers}
                    onResize={() => showFocused(thumbs)} onUpdate={(s) => { carousel.handlers.onUpdate(s); showFocused(thumbs); }}
                    initialSlide={slideIndex(props.index, slides.length)} thumbs={{ swiper: thumbs && !thumbs.destroyed ? thumbs : null }}
                >
                    {slides.map((slide, i) => (
                        <SwiperSlide key={slide.id ?? i} role="group" aria-roledescription={labels.slideRole} aria-label={fill(labels.slide, { number: i + 1, count: slides.length })} {...(props.onClick ? clickable(() => click(slide, i)) : {})}>
                            {props.onClick ? <button type="button" className="udmd-sr" aria-label={slide.title || slide.alt || fill(labels.slide, { number: i + 1, count: slides.length })} onClick={() => click(slide, i)} /> : null}
                            <Slide slide={slide} props={props} labels={labels} eager={i === carousel.index} />
                        </SwiperSlide>
                    ))}
                </Swiper>
                {/* says the slide a reader went to; not while they change by themselves */}
                <p className="udmd-sr" aria-live={carousel.moving ? "off" : "polite"}>{[fill(labels.slide, { number: carousel.index + 1, count: slides.length }), slides[carousel.index]?.title].filter(Boolean).join(": ")}</p>
                {carousel.positions < 2 || (controls === "none" && !pausable) ? null : <Controls place={controls} carousel={carousel} labels={labels} slides={slides} dots={type !== "thumbnails"} loop={props.loop} pausable={pausable} />}
            </section>
            {type === "thumbnails" ? <Thumbnails slides={slides} props={props} labels={labels} carousel={carousel} swiper={thumbs} onSwiper={setThumbs} /> : null}
        </Frame>
    );
}
