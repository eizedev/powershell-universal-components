import { A11y, Autoplay, EffectCards, EffectCoverflow, FreeMode, Thumbs } from "swiper/modules";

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

/** Whether the whole width belongs to one slide. */
export const isWide = (type) => type === "slides" || type === "thumbnails";

/**
 * The options of the carousel's Swiper.
 * @param {object} props New-UDCarousel's props
 * @param {{ reduced: boolean, gap: number }} view
 */
export function carouselOptions(props, { reduced, gap }) {
    const seconds = Number(props.autoPlay) || 0;
    return {
        modules: [A11y, Autoplay, EffectCards, EffectCoverflow, Thumbs],
        ...(TYPES[props.carouselType] || TYPES.slides),
        spaceBetween: isWide(props.carouselType) || props.carouselType === "stack" ? 0 : gap,
        rewind: Boolean(props.loop),
        speed: reduced ? 0 : 400,
        watchSlidesProgress: true,
        grabCursor: true,
        // a slide may hold a form: these keep the mouse to themselves
        noSwipingSelector: "input, textarea, select, .ud-mu-slider, .MuiSlider-root, [contenteditable]",
        // a stylesheet or a grid may change the size without a resize of the window
        observer: true,
        resizeObserver: true,
        autoplay: seconds > 0 && !reduced ? { delay: seconds * 1000, pauseOnMouseEnter: true, disableOnInteraction: false } : false,
        a11y: { enabled: false }
    };
}

export const THUMBNAILS = { modules: [FreeMode, Thumbs], slidesPerView: "auto", freeMode: true, watchSlidesProgress: true };

/** The slide to show for an index that may be missing, a text or out of range. */
export function slideIndex(index, count) {
    const n = Math.trunc(Number(index));
    return count > 0 && Number.isFinite(n) ? Math.min(Math.max(n, 0), count - 1) : 0;
}
