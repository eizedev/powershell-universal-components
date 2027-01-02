"""Makes the videos of the documentation site from the README's films: the same film, with play and pause.

    uv run --with pillow==13.0.0 --with av==19.1.0 docs/site/films/video.py [gantt ...]

Reads docs/assets/readme/<name>-<theme>.webp and writes <name>-<theme>.webm and its poster, a .webp with one
frame, into docs/assets/films/. Run it after encode.py. A README plays no video from the repository, so it
keeps the animated picture. Each video names the hash of the picture it was made from, so that
tests/js/films.test.js finds one that is older than its picture.
"""

import hashlib
import sys
from fractions import Fraction
from pathlib import Path

import av
from av.video.reformatter import ColorRange, Colorspace
from PIL import Image, ImageSequence

ASSETS = Path(__file__).resolve().parents[3] / "docs" / "assets"
# The second of the film its poster shows: the moment that says most about the component.
POSTERS = {
    "operations": 3.6,
    "workshop": 42.5,
    "echarts": 56.1,
    "pivot": 36.7,
    "eventcalendar": 19.5,
    "survey": 43.7,
    "media": 8,
    "gantt": 19.6,
    "tour": 15,
    "commandpalette": 17,
}
MILLISECONDS = Fraction(1, 1000)
# VP9 at a constant quality, 0 (best) to 63: small text stays sharp
VP9 = {"b": "0", "cpu-used": "2", "row-mt": "1"}
DEFAULT_QUALITY = 24
QUALITY = {"media": 32}  # many pictures: 24 makes the video twice as large
# HD video is read as BT.709; without the tag a browser may shift the colours
BT709 = 1


def pictures(film):
    """Yields each picture of the film with its start in milliseconds, the last one once more at the end."""
    start = 0
    for frame in ImageSequence.Iterator(film):
        picture = frame.convert("RGB")
        yield start, picture
        start += frame.info["duration"]
    # so that it stands as long as in the README
    yield start, picture


def encode(film, target, poster_at, quality, source_hash):
    """Writes the film as a video and returns the picture that stands at poster_at, and the length."""
    # bitexact: the same film gives the same file
    with av.open(str(target), "w", options={"fflags": "+bitexact"}) as container:
        container.metadata["comment"] = f"sha256:{source_hash}"
        stream = container.add_stream("libvpx-vp9", rate=25, options={"crf": str(quality), **VP9})
        context = stream.codec_context
        context.width, context.height = film.size
        context.pix_fmt = "yuv420p"
        context.time_base = MILLISECONDS
        context.colorspace = context.color_primaries = context.color_trc = BT709
        context.color_range = ColorRange.MPEG
        for start, picture in pictures(film):
            if start <= poster_at:
                poster = picture
            frame = av.VideoFrame.from_image(picture).reformat(
                format="yuv420p", dst_colorspace=Colorspace.ITU709, dst_color_range=ColorRange.MPEG
            )
            frame.pts, frame.time_base = start, MILLISECONDS
            container.mux(stream.encode(frame))
        container.mux(stream.encode())
    return poster, start


def main():
    for name in sys.argv[1:] or POSTERS:
        for theme in ("light", "dark"):
            target = ASSETS / "films" / f"{name}-{theme}.webm"
            target.parent.mkdir(exist_ok=True)
            # an interrupted run leaves the finished video as it was
            unfinished = target.with_name(f"unfinished-{target.name}")
            source = ASSETS / "readme" / f"{name}-{theme}.webp"
            source_hash = hashlib.sha256(source.read_bytes()).hexdigest()
            with Image.open(source) as film:
                quality = QUALITY.get(name, DEFAULT_QUALITY)
                poster, length = encode(film, unfinished, POSTERS[name] * 1000, quality, source_hash)
            poster.save(target.with_suffix(".webp"), quality=90, method=6)
            unfinished.replace(target)
            print(f"{target.name}: {length // 1000} s, {target.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
