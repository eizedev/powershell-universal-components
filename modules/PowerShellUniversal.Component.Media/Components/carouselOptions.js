import { A11y, EffectCards, EffectCoverflow, EffectFade, EffectFlip, FreeMode, Mousewheel, Thumbs } from "swiper/modules";

/*
 * What each -Type means for Swiper. rewind instead of loop: loop moves the slides' elements around in the
 * page, which React does not know of, and a slide may hold PSU components.
 */
const TYPES = {
    slides: { slidesPerView: 1 },
    cards: { slidesPerView: "auto" },
    coverflow: {
        effect: "coverflow", slidesPerView: "auto", centeredSlides: true, slideToClickedSlide: true,
        coverflowEffect: { rotate: 28, depth: 120, stretch: 0, modifier: 1, slideShadows: false }
    },
    stack: { effect: "cards", slidesPerView: 1, cardsEffect: { slideShadows: false, perSlideOffset: 10, perSlideRotate: 2 } },
    thumbnails: { slidesPerView: 1 }
};

// how one wide slide gives way to the next: -Effect
const EFFECTS = {
    fade: { effect: "fade", fadeEffect: { crossFade: true } },
    flip: { effect: "flip", flipEffect: { slideShadows: false } }
};

/** The fields of a form that may stand in a slide; PSU draws some without a form element. They keep the arrow keys. */
export const FIELDS = "input, textarea, select, [contenteditable], [role=combobox], [role=slider]";

/** What keeps the mouse and a finger to itself, so that it neither pages nor counts as a click on the slide. The last one is Swiper's own class, for the parts of an app. */
export const OWN_POINTER = `${FIELDS}, table, .MuiInputBase-root, .ud-mu-slider, .MuiSlider-root, .udmd-compare, .udmd-thumbnails, .swiper-no-swiping`;

/** Whether the whole width belongs to one slide. */
export const isWide = (type) => type === "slides" || type === "thumbnails";

/**
 * The options of the carousel's Swiper.
 * @param {object} props New-UDCarousel's props
 * @param {{ reduced: boolean, gap: number, nested: boolean }} view
 */
export function carouselOptions(props, { reduced, gap, nested }) {
    return {
        modules: [A11y, EffectCards, EffectCoverflow, EffectFade, EffectFlip, Mousewheel, Thumbs],
        ...(TYPES[props.carouselType] || TYPES.slides),
        ...(isWide(props.carouselType || "slides") ? EFFECTS[props.effect] : undefined),
        spaceBetween: isWide(props.carouselType) || props.carouselType === "stack" ? 0 : gap,
        rewind: Boolean(props.loop),
        // in a slide of another carousel: gets the mouse and a finger before the outer one
        nested,
        speed: reduced ? 0 : props.duration ?? 400,
        // at the first and the last slide the page scrolls on
        mousewheel: props.mouseWheel ? { releaseOnEdges: true } : false,
        watchSlidesProgress: true,
        grabCursor: true,
        // Swiper cancels the pointer event of all others, so they get no mousedown, which MUI's select opens on
        noSwipingSelector: OWN_POINTER,
        // a stylesheet or a grid may change the size without a resize of the window
        observer: true,
        resizeObserver: true,
        a11y: { enabled: false }
    };
}

/** The milliseconds until the next slide comes by itself; 0 for never. */
export const autoPlayDelay = (seconds, reduced) => (reduced || !(Number(seconds) > 0) ? 0 : Number(seconds) * 1000);

export const THUMBNAILS = { modules: [FreeMode, Thumbs], slidesPerView: "auto", freeMode: true, watchSlidesProgress: true };

/** The slide to show for an index that may be missing, a text or out of range. */
export function slideIndex(index, count) {
    const n = Math.trunc(Number(index));
    return count > 0 && Number.isFinite(n) ? Math.min(Math.max(n, 0), count - 1) : 0;
}
