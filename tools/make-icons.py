"""Makes every Property Palette icon from one file, assets/icons/logo.png.

Run it after replacing that file (a square-safe logo on a transparent
background):  python3 tools/make-icons.py

It writes favicon.ico, favicon.svg and apple-touch-icon.png in the site's main
folder, because browsers look for them there, and the rest in assets/icons.
The logo is only resized and given space around it, never redrawn.
"""
import base64
import io
import pathlib

from PIL import Image, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets/icons'
WHITE = (255, 255, 255, 255)
CLEAR = (255, 255, 255, 0)

LOGO = Image.open(OUT / 'logo.png').convert('RGBA')
LOGO = LOGO.crop(LOGO.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox())


def icon(size, share, back=CLEAR, height=None):
    """The logo centred on a size x height canvas, filling `share` of the shorter side."""
    height = height or size
    width = round(min(size, height) * share)
    logo = LOGO.convert('RGBa').resize((width, round(width * LOGO.height / LOGO.width)), Image.LANCZOS).convert('RGBA')
    canvas = Image.new('RGBA', (size, height), back)
    canvas.alpha_composite(logo, ((size - logo.width) // 2, (height - logo.height) // 2))
    return canvas.convert('RGB') if back == WHITE else canvas


def save(image, path):
    image.save(ROOT / path, optimize=True)


# Browser tabs, bookmarks and shortcuts
for size in (16, 32, 48, 96):
    save(icon(size, 1), f'assets/icons/favicon-{size}x{size}.png')
icon(48, 1).save(ROOT / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)],
                 append_images=[icon(16, 1), icon(32, 1)])

# The same picture inside an SVG. It adds a white plate when the browser is dark, where the blue would be hard to see.
picture = io.BytesIO()
icon(192, 1).crop((0, 29, 192, 163)).save(picture, 'PNG', optimize=True)
(ROOT / 'favicon.svg').write_text(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><title>Property Palette</title>'
    '<style>.plate,.dark{display:none}@media(prefers-color-scheme:dark){.plate,.dark{display:inline}.light{display:none}}</style>'
    '<defs><image id="logo" width="192" height="134" href="data:image/png;base64,'
    + base64.b64encode(picture.getvalue()).decode() + '"/></defs>'
    '<use class="light" href="#logo" y="29"/>'
    '<rect class="plate" width="192" height="192" rx="40" fill="#fff"/>'
    '<use class="dark" href="#logo" transform="translate(17 41.2) scale(.823)"/></svg>\n')

# iPhone, iPad, Android and installed app. Apple shows see-through areas as black, so its icons are on white.
save(icon(180, .76, WHITE), 'apple-touch-icon.png')
for size in (152, 167):
    save(icon(size, .76, WHITE), f'assets/icons/apple-touch-icon-{size}x{size}.png')
for size in (192, 512):
    save(icon(size, .92), f'assets/icons/icon-{size}x{size}.png')
    save(icon(size, .62, WHITE), f'assets/icons/icon-maskable-{size}x{size}.png')

# The round logo at the top of the contact form
big = Image.new('RGBA', (768, 768), CLEAR)
ImageDraw.Draw(big).ellipse((0, 0, 767, 767), fill=WHITE)
big = big.convert('RGBa').resize((192, 192), Image.LANCZOS).convert('RGBA')
big.alpha_composite(icon(192, 166 / 192), (0, 0))
save(big, 'assets/icons/logo-round.png')

# Windows tiles, on white
for size in (70, 150, 310):
    save(icon(size, .7, WHITE), f'assets/icons/tile-{size}x{size}.png')
save(icon(310, .85, WHITE, 150), 'assets/icons/tile-310x150.png')
