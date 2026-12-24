import { openTour } from "./tourController.js";
import { useController } from "./useController";

/** New-UDTour: steps over the page, one after another. */
export default function Tour(props) {
    return useController(props, openTour);
}
