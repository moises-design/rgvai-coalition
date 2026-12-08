"""Builds the light community logo and the 1200x630 Open Graph image.

The light logo is the header mark (public/rgvai-community-logo.webp) with the
navy field turned white and the wordmark turned ink, while the blue brush and
the white COMMUNITY lettering stay. The Open Graph image centers that logo
with the tagline on the site's light background.

Usage: python3 scripts/build-og-image.py
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC = os.path.join(ROOT, 'public')
SRC = os.path.join(PUBLIC, 'rgvai-community-logo.webp')
LIGHT = os.path.join(PUBLIC, 'rgvai-community-logo-light.png')
OG = os.path.join(PUBLIC, 'og-image.png')
FONT = '/usr/share/fonts/truetype/macos/Inter-Bold.ttf'

WHITE = np.array([255, 255, 255], np.float32)
INK = np.array([23, 28, 38], np.float32)
BLUE = np.array([0, 112, 255], np.float32)
BG = (251, 251, 253)


def light_logo():
    """Turn the navy field white. Keep the blue. Darken the wordmark.

    COMMUNITY stays white because it sits on the blue brush, below the circle.
    """
    rgb = np.asarray(Image.open(SRC).convert('RGB')).astype(np.float32)
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    blue_score = np.clip((b - np.maximum(r, g) - 28) / 90, 0, 1)
    luma = (r + g + b) / 3
    neutral = np.clip((luma - 21) / (255 - 21), 0, 1)
    brush = np.zeros(rgb.shape[:2], dtype=bool)
    brush[198:, :] = True
    # Outside the brush, white lettering becomes ink. Inside it, white stays white.
    axis = (1 - neutral[:, :, None]) * WHITE + neutral[:, :, None] * np.where(brush[:, :, None], WHITE, INK)
    out = (1 - blue_score[:, :, None]) * axis + blue_score[:, :, None] * BLUE
    rgb_out = np.clip(np.rint(out), 0, 255).astype(np.uint8)
    # The old navy field becomes transparent so the mark sits on any light page.
    alpha = np.clip(np.maximum(blue_score, neutral) * 255, 0, 255).astype(np.uint8)
    logo = Image.fromarray(np.dstack([rgb_out, alpha]), 'RGBA')
    logo.save(LIGHT, 'PNG')
    return logo


def open_graph(logo):
    canvas = Image.new('RGB', (1200, 630), BG)
    fitted = logo.copy()
    fitted.thumbnail((560, 460), Image.Resampling.LANCZOS)
    font = ImageFont.truetype(FONT, 54)
    line = 'AI the Valley can trust'
    draw = ImageDraw.Draw(canvas)
    text_box = draw.textbbox((0, 0), line, font=font)
    text_w = text_box[2] - text_box[0]
    text_h = text_box[3] - text_box[1]
    gap = 36
    block_h = fitted.height + gap + text_h
    top = (630 - block_h) // 2
    canvas.paste(fitted, ((1200 - fitted.width) // 2, top), fitted)
    x = (1200 - text_w) // 2
    y = top + fitted.height + gap - text_box[1]
    draw.text((x, y), line, font=font, fill=(29, 29, 31))
    canvas.save(OG, 'PNG', optimize=True)
    print('wrote', LIGHT, 'and', OG, canvas.size)


if __name__ == '__main__':
    open_graph(light_logo())
