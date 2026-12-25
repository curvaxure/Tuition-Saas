import sys
from PIL import Image
out, fs = sys.argv[1], sys.argv[2:]
ims = [Image.open(f).convert('RGB') for f in fs]
h = max(i.height for i in ims); s = Image.new('RGB', (sum(i.width for i in ims) + 10 * len(ims), h), (128, 128, 128)); x = 0
for i in ims: s.paste(i, (x, 0)); x += i.width + 10
s.save(out)
