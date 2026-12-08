#!/usr/bin/env python3
"""Genera la imagen Open Graph (1200x630) para GestorPOS.

Diseño alineado con el favicon: gradiente azul/cian sobre fondo navy, pill
con el nombre de la marca y titular corto. No necesita ImageMagick ni sharp.

Salida:
  frontend/public/og-image.png   1200x630  PNG

Uso:  python3 scripts/generar-og-image.py
"""

import os

import numpy as np
from PIL import Image, ImageDraw, ImageFont

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLICO = os.path.join(RAIZ, "frontend", "public")
OG = os.path.join(PUBLICO, "og-image.png")

W, H = 1200, 630
BLANCO = (255, 255, 255, 255)
BLANCO_SUAVE = (255, 255, 255, 220)
BLANCO_FONDO = (255, 255, 255, 20)
TINTA = (0x0F, 0x17, 0x2A, 255)
AZUL_A, AZUL_B = (0x3B, 0x82, 0xF6), (0x1D, 0x4E, 0xD8)
CIAN_A, CIAN_B = (0x38, 0xBD, 0xF8), (0x06, 0xB6, 0xD4)

FONT_BOLD = "/usr/share/fonts/truetype/ubuntu/Ubuntu-B.ttf"
FONT_REG = "/usr/share/fonts/truetype/ubuntu/Ubuntu[wdth,wght].ttf"


def gradiente(w, h, c1, c2):
    """Gradiente lineal diagonal (0,0)->(w,h) como array numpy."""
    w, h = max(int(w), 1), max(int(h), 1)
    yy, xx = np.mgrid[0:h, 0:w]
    t = (xx / max(w - 1, 1) + yy / max(h - 1, 1)) / 2.0
    t = t[..., None]
    a, b = np.array(c1, float), np.array(c2, float)
    rgb = np.clip(a * (1 - t) + b * t, 0, 255).round().astype(np.uint8)
    out = np.zeros((h, w, 4), dtype=np.uint8)
    out[..., :3] = rgb
    out[..., 3] = 255
    return Image.fromarray(out, "RGBA")


def text_size(d, text, font):
    bbox = d.textbbox((0, 0), text, font=font)
    return bbox[2] - bbox[0], bbox[3] - bbox[1]


def main():
    img = gradiente(W, H, AZUL_A, CIAN_B)
    d = ImageDraw.Draw(img)

    # Marco sutil
    d.rounded_rectangle([40, 40, W - 40, H - 40], radius=40, outline=(255, 255, 255, 40), width=2)

    # Pill
    f_pill = ImageFont.truetype(FONT_BOLD, 30)
    pill = "GESTORPOS · PYME"
    tw, th = text_size(d, pill, f_pill)
    px, py = (W - tw) / 2 - 45, 216
    d.rounded_rectangle([px, py - 24, px + tw + 90, py + th + 24], radius=24, fill=BLANCO_FONDO)
    d.text((px, py), pill, font=f_pill, fill=(255, 255, 255, 255))

    # Titular
    f_title = ImageFont.truetype(FONT_BOLD, 110)
    title = "GestorPOS"
    tw, th = text_size(d, title, f_title)
    d.text(((W - tw) / 2, 300), title, font=f_title, fill=BLANCO)

    # Subtítulo
    f_sub = ImageFont.truetype(FONT_REG, 44)
    subtitle = "Ventas, inventario y facturación en un solo lugar."
    tw, th = text_size(d, subtitle, f_sub)
    d.text(((W - tw) / 2, 450), subtitle, font=f_sub, fill=BLANCO_SUAVE)

    os.makedirs(os.path.dirname(OG), exist_ok=True)
    img.save(OG, "PNG", optimize=True)
    print(f"  {OG} {img.size[0]}x{img.size[1]}")


if __name__ == "__main__":
    main()
