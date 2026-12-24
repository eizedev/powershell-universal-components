import { useCallback, useEffect, useRef, useState } from "react";
import { answerStateRequests } from "../../../shared/js/elementState.js";
import { createHandOver } from "../../../shared/js/handOver.js";
import { useLatest } from "../../../shared/js/useLatest.js";
import { slideIndex } from "./carouselOptions.js";
import { useAutoPlay } from "./useAutoPlay.js";
import { useSetElement } from "./useSetElement.js";

// PSU remounts the component on a light/dark switch and when a modal opens: the reader's slide stays
const handOver = createHandOver();

/** Slides the reader cannot see are out of the reach of the Tab key and of a screen reader. */
function hideUnseen(swiper) {
    for (const slide of swiper.slides) slide.toggleAttribute("inert", !slide.classList.contains("swiper-slide-visible"));
}

/**
 * index: the first slide in view, until: the last one that is whole in view. Where several stand side by
 * side, the last ones never come first, so there are fewer positions than slides.
 */
function stateOf(swiper) {
    const positions = swiper.snapGrid.length;
    const whole = [...swiper.slides].findLastIndex((slide) => slide.classList.contains("swiper-slide-fully-visible"));
    return {
        index: swiper.activeIndex, until: Math.max(whole, swiper.activeIndex), first: swiper.isBeginning, last: swiper.isEnd,
        // not snapIndex, which stays behind when a slide is chosen while the last one still moves
        position: swiper.isEnd ? positions - 1 : Math.min(swiper.activeIndex, positions - 1), positions
    };
}
const isSame = (a, b) => Object.keys(a).every((key) => a[key] === b[key]);

/**
 * The state of one carousel and what moves it.
 * @param {object} props New-UDCarousel's props
 * @param {object[]} slides
 * @param {number} delay milliseconds between two slides, 0 without -AutoPlay
 */
export function useCarousel(props, slides, delay) {
    const swiper = useRef(null);
    const latest = useLatest({ props, slides });
    const [at, setAt] = useState(() => {
        const index = slideIndex(props.index, slides.length);
        return { index, until: index, first: true, last: false, position: index, positions: slides.length };
    });
    const next = useCallback(() => {
        const s = swiper.current;
        if (s?.isEnd) s.slideTo(0);
        else s?.slideNext();
    }, []);
    const { playing, setPlaying, touch, watch } = useAutoPlay(delay, at, next);
    const shown = useLatest(at.index);
    const left = useLatest(playing);
    const given = useRef(props.index);
    const restoring = useRef(false);

    const update = useCallback((s) => {
        hideUnseen(s);
        const now = stateOf(s);
        setAt((before) => (isSame(before, now) ? before : now));
    }, []);

    useEffect(() => {
        const kept = handOver.take(props.id);
        if (kept !== null && swiper.current) {
            // without -OnChange: the reader did not move, but Swiper tells of it all the same
            restoring.current = true;
            swiper.current.slideTo(slideIndex(kept.index, latest.current.slides.length), 0);
            restoring.current = false;
            update(swiper.current);
            if (!kept.playing) setPlaying(false);
        }
        const keep = () => handOver.give(props.id, { index: shown.current, playing: left.current });
        return keep;
    }, [props.id, latest, shown, left, update, setPlaying]);
    useSetElement(props.id, "index", (index) => swiper.current?.slideTo(slideIndex(index, latest.current.slides.length)));
    // another -Index from the command, such as in a New-UDDynamic
    useEffect(() => {
        if (given.current === props.index) return;
        given.current = props.index;
        if (props.index !== undefined && props.index !== null) swiper.current?.slideTo(slideIndex(props.index, latest.current.slides.length));
    }, [props.index, latest]);
    useEffect(() => answerStateRequests(window.UniversalDashboard, props.id, () => ({
        id: props.id, index: shown.current, value: latest.current.slides[shown.current]?.value ?? null, count: latest.current.slides.length
    })), [props.id, latest, shown]);

    const changed = useCallback((s) => {
        update(s);
        const { props: p, slides: all } = latest.current;
        // Swiper tells of the first slide too, when -Index names another than the first
        if (s.initialized && !restoring.current && s.previousIndex !== s.activeIndex) p.onChange?.({ id: p.id, index: s.activeIndex, value: all[s.activeIndex]?.value ?? null });
    }, [latest, update]);
    const step = (by) => (by < 0 ? swiper.current?.slidePrev() : swiper.current?.slideNext());
    return {
        ...at, playing, step, watch, toggle: () => setPlaying(!playing),
        go: (index) => swiper.current?.slideTo(index),
        handlers: { onSwiper: (s) => { swiper.current = s; }, onAfterInit: update, onSlideChange: changed, onProgress: update, onSlidesUpdated: update, onUpdate: update, onTransitionEnd: update, onTouchStart: () => touch(true), onTouchEnd: () => touch(false) }
    };
}
