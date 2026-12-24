import { useCallback, useEffect, useRef, useState } from "react";
import { answerStateRequests } from "../../../shared/js/elementState.js";
import { createHandOver } from "../../../shared/js/handOver.js";
import { useLatest } from "../../../shared/js/useLatest.js";
import { slideIndex } from "./carouselOptions.js";

// PSU remounts the component on a light/dark switch and when a modal opens: the reader's slide stays
const handOver = createHandOver();

/** Slides the reader cannot see are out of the reach of the Tab key and of a screen reader. */
function hideUnseen(swiper) {
    for (const slide of swiper.slides) slide.toggleAttribute("inert", !slide.classList.contains("swiper-slide-visible"));
}

const stateOf = (swiper) => ({ index: swiper.activeIndex, first: swiper.isBeginning, last: swiper.isEnd });
const isSame = (a, b) => a.index === b.index && a.first === b.first && a.last === b.last;

/**
 * The state of one carousel and what moves it.
 * @param {object} props New-UDCarousel's props
 * @param {object[]} slides
 * @param {boolean} autoplay
 */
export function useCarousel(props, slides, autoplay) {
    const swiper = useRef(null);
    const latest = useLatest({ props, slides });
    const [at, setAt] = useState(() => ({ index: slideIndex(props.index, slides.length), first: true, last: false }));
    const [playing, setPlaying] = useState(autoplay);
    const shown = useLatest(at.index);

    useEffect(() => {
        const kept = handOver.take(props.id);
        if (kept !== null) swiper.current?.slideTo(slideIndex(kept, latest.current.slides.length), 0);
        const keep = () => handOver.give(props.id, shown.current);
        return keep;
    }, [props.id, latest, shown]);
    // Set-UDElement -Properties @{ index = 2 }
    useEffect(() => {
        if (props.index !== undefined && props.index !== null) swiper.current?.slideTo(slideIndex(props.index, latest.current.slides.length));
    }, [props.index, latest]);
    useEffect(() => answerStateRequests(window.UniversalDashboard, props.id, () => ({
        id: props.id, index: shown.current, value: latest.current.slides[shown.current]?.value ?? null, count: latest.current.slides.length
    })), [props.id, latest, shown]);

    const update = useCallback((s) => {
        hideUnseen(s);
        const now = stateOf(s);
        setAt((before) => (isSame(before, now) ? before : now));
    }, []);
    const changed = useCallback((s) => {
        update(s);
        const { props: p, slides: all } = latest.current;
        if (s.previousIndex !== s.activeIndex) p.onChange?.({ id: p.id, index: s.activeIndex, value: all[s.activeIndex]?.value ?? null });
    }, [latest, update]);
    const step = (by) => (by < 0 ? swiper.current?.slidePrev() : swiper.current?.slideNext());
    const toggle = () => {
        if (playing) swiper.current?.autoplay.stop();
        else swiper.current?.autoplay.start();
        setPlaying(!playing);
    };
    // a slide does not leave a reader who is in it with the keyboard; a click moves the focus too, but does not count
    const focus = {
        onFocus: (e) => { if (playing && e.target.matches(":focus-visible")) swiper.current?.autoplay.pause(); },
        onBlur: (e) => { if (playing && !e.currentTarget.contains(e.relatedTarget)) swiper.current?.autoplay.resume(); }
    };
    return {
        ...at, playing, step, toggle, focus,
        go: (index) => swiper.current?.slideTo(index),
        handlers: { onSwiper: (s) => { swiper.current = s; }, onAfterInit: update, onSlideChange: changed, onProgress: update, onSlidesUpdated: update, onUpdate: update }
    };
}
