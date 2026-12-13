"""Generate renderer/icon.png + icon.ico matching the LastWave logo:
lime (#C9FB00) circle with dark-teal (#012226) equaliser bars, using the
exact bar geometry from upstream res/drawable/ic_launcher_logo.xml."""
import os
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
RENDERER = os.path.join(ROOT, "renderer")

BARS = [  # x, y, w, h, rx in the 108x108 logo viewport
    (12.92, 36.47, 11.97, 41.92, 5.99),
    (36.86, 16.58, 12.29, 76.00, 6.14),
    (60.54, 23.12, 12.50, 61.70, 6.25),
    (81.21, 33.72, 12.50, 40.45, 6.25),
]


def make(size):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    s = size / 108.0
    d.ellipse([1 * s, 1 * s, 107 * s, 107 * s], fill=(201, 251, 0, 255))
    for (x, y, w, h, r) in BARS:
        d.rounded_rectangle([x * s, y * s, (x + w) * s, (y + h) * s], radius=r * s, fill=(1, 34, 38, 255))
    return img


def main():
    icon = make(512)
    icon.save(os.path.join(RENDERER, "icon.png"))
    icon.save(
        os.path.join(RENDERER, "icon.ico"),
        sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )
    print("wrote renderer/icon.png and renderer/icon.ico (lime logo)")


if __name__ == "__main__":
    main()
