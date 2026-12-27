"""
做界面用的字体：从 975 圆体里取出界面用到的字和 3755 个常用字（搜索框里什么都可能打），存成 src/ui/font/round.woff2。

    python3 scripts/font.py LXGW975YuanSC-700W.ttf

原字体在 https://github.com/lxgw/975Yuan/releases ，SIL OFL 1.1。改过的字体不能再用它保留的名字，所以叫 Murmur Round。
平时不用跑。加了新的界面文字，打包时会说缺哪几个字，那时再跑一次。
字从哪来：先打包，再从打好的网页里把出现过的字全找出来，所以注释里的字不算。
要 fonttools 和 brotli。
"""

import re
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parent.parent
if len(sys.argv) < 2:
    raise SystemExit(__doc__)
source = Path(sys.argv[1]).expanduser()
page = Path(sys.argv[2]) if len(sys.argv) > 2 else root / "dist/index.html"
out = Path(sys.argv[3]) if len(sys.argv) > 3 else root / "src/ui/font/round.woff2"

text = page.read_text("utf8")
# 小图是一大串编码，里面没有字
text = re.sub(r'<script type="application/json".*?</script>', "", text, flags=re.S)
text = re.sub(r"\\u([0-9a-fA-F]{4})", lambda m: chr(int(m[1], 16)), text)
used = {c for c in text if "\u2e80" <= c <= "\uffef"} | {chr(c) for c in range(0x20, 0x7F)} | set("·…×–—“”‘’°↑↓←→⌘⌥⇧")
# 常用字：国标一级字库
for a in range(0xB0, 0xD8):
    for b in range(0xA1, 0xFF):
        try:
            used.add(bytes([a, b]).decode("gb2312"))
        except UnicodeDecodeError:
            pass

font = TTFont(source)
have = set(map(chr, font.getBestCmap()))
o = subset.Options()
o.flavor = "woff2"
o.layout_features = ["kern", "liga", "tnum"]
o.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
o.notdef_outline = True
cut = subset.Subsetter(o)
cut.populate(text="".join(sorted(used & have)))
cut.subset(font)
names = font["name"]
for i, value in {1: "Murmur Round", 2: "Regular", 3: "Murmur Round 1.0", 4: "Murmur Round", 6: "MurmurRound-Regular"}.items():
    for record in [n for n in names.names if n.nameID == i]:
        names.removeNames(i, record.platformID, record.platEncID, record.langID)
    names.setName(value, i, 3, 1, 0x409)
out.parent.mkdir(exist_ok=True)
subset.save_font(font, str(out), o)
# 打包时照着它查有没有缺字
(out.parent / "chars.txt").write_text("".join(sorted(used & have)), "utf8")
print(f"{len(used & have)} 个字，{out.stat().st_size // 1024} KB；字体里本来就没有的：{''.join(sorted(used - have)) or '没有'}")
