"""Turns the supplied PNG artwork into the WebP files under public/images/hydcoop.
Usage: python3 scripts/build-images.py <folder with the 21 supplied PNGs>
Icons: transparent padding is trimmed, then each is centred on a square so its longer side fills 94%.
Nothing is redrawn or recoloured. The hero keeps its original 4:3 canvas."""
import sys, pathlib
from PIL import Image

NAMES = ["hero-illustration", "icon-society", "icon-membership", "icon-loans", "icon-savings", "icon-share-capital",
         "icon-nominees", "icon-welfare", "icon-scholarships", "icon-retirement", "icon-deductions", "icon-statements",
         "icon-surety", "icon-grievances", "icon-transparency", "icon-notices", "icon-helpdesk", "icon-login",
         "icon-digital-services", "icon-board", "icon-documents"]
src = pathlib.Path(sys.argv[1])
out = pathlib.Path(__file__).resolve().parent.parent / "public/images/hydcoop"
out.mkdir(parents=True, exist_ok=True)
files = {int(p.name.split()[1]): p for p in src.glob("*.png")}
assert sorted(files) == list(range(1, 22)), "expected images numbered 1 to 21"

for number, name in enumerate(NAMES, 1):
    im = Image.open(files[number])
    if number == 1:
        im.convert("RGB").save(out / f"{name}.webp", quality=90, method=6)
        continue
    im = im.convert("RGBA")
    im = im.crop(im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox())
    side = round(max(im.size) / 0.94)
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(im, ((side - im.width) // 2, (side - im.height) // 2))
    canvas.resize((720, 720), Image.LANCZOS).save(out / f"{name}.webp", quality=90, alpha_quality=100, method=6)
