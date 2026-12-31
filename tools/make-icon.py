from PIL import Image, ImageDraw, ImageFont, ImageFilter
from pathlib import Path

out = Path(__file__).resolve().parent.parent / "desktop" / "build"
out.mkdir(parents=True, exist_ok=True)
S = 1024
img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(img)
# rounded square with transparent corners
pad = 52
radius = 196
d.rounded_rectangle([pad, pad, S-pad, S-pad], radius=radius, fill=(192, 81, 58, 255))
# subtle warm top highlight and darker bottom
glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
gd = ImageDraw.Draw(glow)
gd.rounded_rectangle([pad+10, pad+10, S-pad-10, S-pad-10], radius=radius-10, fill=(255, 255, 255, 22))
img = Image.alpha_composite(img, glow)
d = ImageDraw.Draw(img)
# thin inner border
d.rounded_rectangle([pad+22, pad+22, S-pad-22, S-pad-22], radius=radius-22, outline=(255, 248, 238, 60), width=5)
# soft inner shadow at bottom
sh = Image.new("RGBA", (S, S), (0, 0, 0, 0))
sd = ImageDraw.Draw(sh)
sd.rounded_rectangle([pad, S*0.55, S-pad, S-pad], radius=radius, fill=(80, 28, 18, 46))
sh = sh.filter(ImageFilter.GaussianBlur(55))
img = Image.alpha_composite(img, sh)
d = ImageDraw.Draw(img)
# white 鹤 in KaiTi
font_path = r"C:\Windows\Fonts\STKAITI.TTF"
font = ImageFont.truetype(font_path, 560)
text = "鹤"
bbox = d.textbbox((0, 0), text, font=font)
tw, th = bbox[2]-bbox[0], bbox[3]-bbox[1]
x = (S - tw) / 2 - bbox[0]
y = (S - th) / 2 - bbox[1] - 18
# shadow
shadow = Image.new("RGBA", (S, S), (0,0,0,0))
sd2 = ImageDraw.Draw(shadow)
sd2.text((x+10, y+14), text, font=font, fill=(70, 22, 13, 80))
shadow = shadow.filter(ImageFilter.GaussianBlur(14))
img = Image.alpha_composite(img, shadow)
d = ImageDraw.Draw(img)
d.text((x, y), text, font=font, fill=(255, 248, 238, 255))
# small bottom accent line
d.rounded_rectangle([S/2-88, S-176, S/2+88, S-160], radius=8, fill=(255, 248, 238, 110))
img.save(out / "icon.png")
img.resize((256, 256), Image.LANCZOS).save(out / "icon-256.png")
img.resize((64, 64), Image.LANCZOS).save(out / "icon-64.png")
sizes = [(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (24, 24), (16, 16)]
img.resize((256,256), Image.LANCZOS).save(out / "icon.ico", format="ICO", sizes=sizes)
print("icon written", (out/"icon.ico").stat().st_size)
