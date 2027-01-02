"""Makes the animated WebP files of the README from the frames record.mjs took.

    uv run --with pillow==13.0.0 docs/site/films/encode.py light|dark [echarts gantt ...]

Reads test-results/films/<name>-<theme>/ and writes docs/assets/readme/<name>-<theme>.webp.
"""

import json
import sys
from bisect import bisect_right
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
STEP = 80  # milliseconds a frame stands at least
LAST = 3000  # the last frame stands longer, then the film starts again; record.mjs may ask for another time
QUALITY = {"media": 75}  # many pictures: 90 makes the file twice as large
DEFAULT_QUALITY = 90


def read_frames(folder):
    """The pictures with the milliseconds each stands, with a short fade where the film was cut."""
    record = json.loads((folder / "frames.json").read_text())
    frames = record["frames"]
    times = [frame["time"] - frames[0]["time"] for frame in frames]
    pictures, durations, last = [], [], None
    for time in range(0, int(times[-1]) + 1, STEP):
        index = bisect_right(times, time) - 1
        if index == last:
            durations[-1] += STEP
            continue
        picture = Image.open(folder / frames[index]["file"]).convert("RGB")
        if last is not None and any(last < cut <= index for cut in record["cuts"]):
            before = pictures[-1]
            pictures += [Image.blend(before, picture, share) for share in (0.25, 0.5, 0.75)]
            durations += [70, 70, 70]
        # the browser also sends frames in which nothing changed
        if pictures and picture.tobytes() == pictures[-1].tobytes():
            durations[-1] += STEP
        else:
            pictures.append(picture)
            durations.append(STEP)
        last = index
    durations[-1] = record.get("last", LAST)
    return pictures, durations


def main():
    theme, *names = sys.argv[1:] or [""]
    if theme not in ("light", "dark"):
        sys.exit(__doc__)
    recorded = ROOT / "test-results" / "films"
    for name in names or sorted(path.name.rsplit("-", 1)[0] for path in recorded.glob(f"*-{theme}")):
        pictures, durations = read_frames(recorded / f"{name}-{theme}")
        target = ROOT / "docs" / "assets" / "readme" / f"{name}-{theme}.webp"
        options = {"quality": QUALITY.get(name, DEFAULT_QUALITY), "method": 4, "minimize_size": True}
        pictures[0].save(target, save_all=True, append_images=pictures[1:], duration=durations, loop=0, **options)
        print(f"{target.name}: {len(pictures)} frames, {sum(durations) // 1000} s, {target.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
