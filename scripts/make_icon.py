"""Generate renderer/icon.png + icon.ico from the same artwork as icon.svg."""
import os
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
RENDERER = os.path.join(ROOT, "renderer")


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def make(size):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    c1, c2 = (139, 124, 246), (217, 70, 239)
    # diagonal gradient inside a rounded rect (drawn row-by-row, masked)
    mask = Image.new("L", (size, size), 0)
    md = ImageDraw.Draw(mask)
    r = int(size * 0.215)
    md.rounded_rectangle([0, 0, size - 1, size - 1], radius=r, fill=255)
    grad = Image.new("RGB", (size, size))
    gd = ImageDraw.Draw(grad)
    for y in range(size):
        for x_band in range(0, size, 4):
            t = (x_band + y) / (2 * size)
            gd.rectangle([x_band, y, min(x_band + 4, size), y], fill=lerp(c1, c2, min(t, 1)))
    img.paste(grad, (0, 0), mask)
    d = ImageDraw.Draw(img)
    bars = [(0.23, 0.40, 0.60), (0.335, 0.305, 0.695), (0.44, 0.207, 0.793), (0.547, 0.344, 0.656), (0.652, 0.441, 0.559)]
    bw = size * 0.066
    cx_unit = size / 512.0
    for (x_frac, y_frac, h_frac) in bars:
        x = x_frac * 512 * cx_unit
        h = h_frac * 512 * cx_unit
        y = y_frac * 512 * cx_unit
        d.rounded_rectangle([x, y, x + bw, y + h], radius=bw / 2, fill=(255, 255, 255, 255))
    return img


def main():
    icon = make(512)
    icon.save(os.path.join(RENDERER, "icon.png"))
    icon.save(
        os.path.join(RENDERER, "icon.ico"),
        sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )
    print("wrote renderer/icon.png and renderer/icon.ico")


if __name__ == "__main__":
    main()
