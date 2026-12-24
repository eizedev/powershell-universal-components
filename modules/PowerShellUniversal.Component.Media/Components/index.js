import { withComponentFeatures } from "universal-dashboard";
import "swiper/css";
import "swiper/css/effect-cards";
import "swiper/css/effect-coverflow";
import "swiper/css/thumbs";
import "react-photo-album/rows.css";
import "react-photo-album/masonry.css";
import "yet-another-react-lightbox/styles.css";
import "yet-another-react-lightbox/plugins/captions.css";
import "yet-another-react-lightbox/plugins/counter.css";
import "yet-another-react-lightbox/plugins/thumbnails.css";
import "@videojs/html/video/skin.css";
import "./media.css";
import Carousel from "./Carousel";
import Gallery from "./Gallery";
import ImageCompare from "./ImageCompare";
import NumberTile from "./NumberTile";
import NumberGroup from "./NumberGroup";
import Video from "./Video";

// The strings are the `type` the New-UD* commands return.
UniversalDashboard.register("ud-carousel", withComponentFeatures(Carousel));
UniversalDashboard.register("ud-number", withComponentFeatures(NumberTile));
UniversalDashboard.register("ud-number-group", withComponentFeatures(NumberGroup));
UniversalDashboard.register("ud-gallery", withComponentFeatures(Gallery));
UniversalDashboard.register("ud-image-compare", withComponentFeatures(ImageCompare));
UniversalDashboard.register("ud-media-video", withComponentFeatures(Video));
