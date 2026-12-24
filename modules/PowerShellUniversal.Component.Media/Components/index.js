import { withComponentFeatures } from "universal-dashboard";
import "swiper/css";
import "swiper/css/effect-cards";
import "swiper/css/effect-coverflow";
import "swiper/css/thumbs";
import "./media.css";
import Carousel from "./Carousel";
import NumberTile from "./NumberTile";
import NumberGroup from "./NumberGroup";

// The strings are the `type` the New-UD* commands return.
UniversalDashboard.register("ud-carousel", withComponentFeatures(Carousel));
UniversalDashboard.register("ud-number", withComponentFeatures(NumberTile));
UniversalDashboard.register("ud-number-group", withComponentFeatures(NumberGroup));
