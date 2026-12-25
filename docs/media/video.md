---
title: Video
description: "New-UDVideo plays a video file in the Video.js player, with subtitles, a poster and events for start, pause and end."
---

# Video

`New-UDVideo` plays a video file in the [Video.js](https://videojs.org/) player: play, volume, speed, subtitles and full
screen, with the mouse, a finger or the keyboard.

## What is in the server room?

--8<-- "examples/what-is-in-the-server-room.md"

![The video player in the light theme: a film of a server room with a subtitle, and the controls for subtitles, settings, picture in picture and full screen](../assets/media-video-light.png#only-light)
![The video player in the dark theme: a film of a server room with a subtitle, and the controls for subtitles, settings, picture in picture and full screen](../assets/media-video-dark.png#only-dark)

The gear holds the speed and the language of the subtitles. The button beside it is picture in picture: the film goes on
in a small window above other pages, in browsers that offer it. On an iPhone, a reader can also send the film to a TV with
AirPlay.

## Files

The film above belongs to this site: [use your own](pictures.md#where-pictures-may-come-from). The module takes files, not
pages of a video service such as YouTube, and converts nothing. What the reader's browser plays depends on the file:

- MP4 with H.264 plays in all common browsers. A WebM file, such as a recording from a browser, may stay black on an iPhone.
- The server should answer requests for a part of a file (HTTP `Range`). PSU's published folders send the whole file
  (checked with PSU 2027.1.2). In Chrome and Edge, a reader cannot jump within such a film, and an iPhone may refuse it:
  [Apple asks for these parts](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/CreatingVideoforSafarioniPhone/CreatingVideoforSafarioniPhone.html).
  A published folder is enough for a short film. Put a long one, or one for iPhones, on a web server that answers with parts.

Without `-Height`, the video is 16 to 9 and at most 480 pixels high, and its card is as wide as that asks for. With
[`-FullWidth`](carousel.md#a-start-page), the player fills the width, with black beside the film where it is not as wide.

`-Poster` names a picture to show before the start. Without it, a computer shows the
first frame and an iPhone a black area.

## Subtitles

`-Captions` takes one hashtable per language, with `source`, `language` and, for the menu, `label`. The files are
[WebVTT](https://developer.mozilla.org/en-US/docs/Web/API/WebVTT_API). `-ShowCaptions` switches the first one on.
The subtitles a reader chooses, or switches off, stay when the app shows another film or changes between light and dark.

From the app's own server, subtitles need no permission. From another server, both the subtitles and the video need the
permission of their server (CORS), or the browser loads neither.

## Starting by itself

With `-AutoPlay` the video starts without sound, because browsers allow it only so. It stays off for readers who asked
their system for less motion.

## Events and state

| Event | Runs when |
| --- | --- |
| `-OnPlay` | the video starts or goes on |
| `-OnPause` | the reader stops it |
| `-OnEnd` | it has reached its end; not together with `-Loop` |

`$EventData` has `id` and `time`, in seconds. `Get-UDElement` returns `time`, `duration` and `playing`.

The events come from the reader's browser, and a reader can jump to the end. They are no proof that someone has watched
the video.

## Language

The player is in English and German. In every other language it is in English.
