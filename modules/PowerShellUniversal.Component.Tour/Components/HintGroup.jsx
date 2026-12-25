import { createHints } from "./hintsController.js";
import { useController } from "./useController";

/** New-UDHintGroup: beacons at elements of the page, each opening a small window. */
export default function HintGroup(props) {
    return useController(props, "hints", createHints);
}
