import { isPicture } from "../../../shared/js/address.js";

/*
 * Which addresses a form may load from, on top of the rule of shared/js/address.js.
 */

/** The answer of a signature: a picture that is in the text itself, never the address of one. */
export const pictureOnly = (value) => (isPicture(value) ? value : undefined);

/** Whether an image or video may load from an address: the rule, or a picture inside the definition itself. */
export const imageRule = (isAllowed) => (address) => typeof address === "string" && (isPicture(address) || (!address.includes("{") && isAllowed(address)));

/** Whether a frame may load from an address: only YouTube's player, a page of any other server could show anything. */
export const frameRule = (isAllowed) => (address) => typeof address === "string" && /^https:\/\/(?:www\.)?youtube(?:-nocookie)?\.com\/embed\/[\w-]+(?:\?[^#{]*)?$/.test(address) && isAllowed(address);

/** A link to YouTube, as SurveyJS knows it. */
export const isYouTube = (address) => /^(?:https?:\/\/)?(?:(?:www\.|m\.)?youtube\.com|youtu\.be)\//i.test(address);

/** YouTube's address without cookies, which SurveyJS does not know: it would draw it as a picture. */
export const isYouTubeNoCookie = (address) => /^(?:https?:\/\/)?(?:www\.)?youtube-nocookie\.com\//i.test(address);

/** CSS that may load something, also with an escape in the function's name. */
export const CSS_LOADS = /(?:url|image|image-set|src|cross-fade)\s*\(|\\/i;
