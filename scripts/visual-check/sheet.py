# python3 -I sheet.py <dir> <out.png> [cols] — contact sheet with captions
import sys, os
from PIL import Image, ImageDraw
d, out = sys.argv[1], sys.argv[2]; cols = int(sys.argv[3]) if len(sys.argv) > 3 else 6
files = sorted(f for f in os.listdir(d) if f.endswith('.png'))
ims = [Image.open(os.path.join(d, f)) for f in files]
tw = 300 if ims[0].width < 600 else 480
th = int(ims[0].height * tw / ims[0].width)
rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (cols * (tw + 10) + 10, rows * (th + 30) + 10), (128, 128, 128))
dr = ImageDraw.Draw(sheet)
for i, (f, im) in enumerate(zip(files, ims)):
    x = 10 + (i % cols) * (tw + 10); y = 10 + (i // cols) * (th + 30)
    sheet.paste(im.convert('RGB').resize((tw, th)), (x, y + 20))
    dr.text((x, y + 4), f[:-4][:48], fill=(255, 255, 255))
sheet.save(out)
print(out, len(files))
