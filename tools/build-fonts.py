#!/usr/bin/env python3
"""온서 溫書 — 글꼴 다시 만들기

사이트에 실제로 쓰인 글자만 모아 작은 글꼴 파일(-core)을 만들고,
assets/style.css 의 글꼴 구간(/* fonts:start */ ~ /* fonts:end */)을 새로 씁니다.

  준비 :  pip install fonttools brotli
  실행 :  python3 tools/build-fonts.py        (사이트 폴더에서)

안 돌려도 사이트는 잘 보입니다. 새로 적은 글자가 작은 파일에 없으면
브라우저가 전체 글꼴(약 180KB)을 한 번 더 받아 올 뿐입니다.
글을 많이 채운 뒤 한 번 돌려 두면 첫 화면이 다시 가벼워집니다.
"""
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

SITE = Path(__file__).resolve().parent.parent
FONTS = SITE / "assets" / "fonts"
CSS = SITE / "assets" / "style.css"

# (CSS 굵기, 전체 글꼴, 작은 글꼴)
FACES = [
    (400, "solmoe-light.woff2", "solmoe-light-core.woff2"),
    (500, "solmoe-medium.woff2", "solmoe-medium-core.woff2"),
]
ALWAYS = "ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ" + " 0123456789.,·!?…~-()'\"“”‘’:"   # 내리는 자음 + 기본 부호
TEXT_ATTRS = {"data-slot", "alt", "title", "aria-label", "placeholder"}


class Reader(HTMLParser):
    """HTML 에서 화면에 보이는 글자만 모읍니다(주석·스크립트·스타일 제외)."""

    def __init__(self):
        super().__init__()
        self.chars = set()
        self.mute = 0

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self.mute += 1
        for name, value in attrs:
            if name in TEXT_ATTRS and value:
                self.chars.update(value)

    def handle_endtag(self, tag):
        if tag in ("script", "style") and self.mute:
            self.mute -= 1

    def handle_data(self, data):
        if not self.mute:
            self.chars.update(data)


def used_chars():
    reader = Reader()
    for page in sorted(SITE.glob("*.html")):
        reader.feed(page.read_text(encoding="utf-8"))
    chars = reader.chars | set(ALWAYS)
    # CSS 의 content:"…" 안에 적은 글자
    for found in re.findall(r'content:"([^"]*)"', CSS.read_text(encoding="utf-8")):
        chars.update(found)
    return {ord(c) for c in chars if c >= " "}


def ranges(codepoints):
    """[0x41, 0x42, 0x43, 0x50] → 'U+41-43,U+50'"""
    out, run = [], []
    for cp in sorted(codepoints):
        if run and cp == run[-1] + 1:
            run.append(cp)
            continue
        if run:
            out.append(run)
        run = [cp]
    if run:
        out.append(run)
    return ",".join(f"U+{r[0]:X}" if len(r) == 1 else f"U+{r[0]:X}-{r[-1]:X}" for r in out)


def make_core(full_path, core_path, wanted):
    font = TTFont(full_path)
    have = set(font.getBestCmap())
    keep = sorted(wanted & have)
    options = subset.Options()
    options.flavor = "woff2"
    options.hinting = False
    options.layout_features = ["*"]
    options.legacy_kern = True
    options.notdef_outline = True
    options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 7, 8, 11, 13, 14]
    options.name_languages = ["*"]
    maker = subset.Subsetter(options)
    maker.populate(unicodes=keep)
    maker.subset(font)
    font.flavor = "woff2"
    font.save(core_path)
    return have, keep


def main():
    wanted = used_chars()
    rules = []
    core_rules = []
    for weight, full_name, core_name in FACES:
        have, keep = make_core(FONTS / full_name, FONTS / core_name, wanted)
        size = (FONTS / core_name).stat().st_size
        print(f"{core_name}: 글자 {len(keep)}개, {size / 1024:.1f}KB")
        rules.append(
            f'@font-face{{font-family:Solmoe;font-weight:{weight};font-display:swap;'
            f'src:url(fonts/{full_name}) format("woff2");unicode-range:{ranges(have - set(keep))}}}'
        )
        core_rules.append(
            f'@font-face{{font-family:Solmoe;font-weight:{weight};font-display:block;'
            f'src:url(fonts/{core_name}) format("woff2");unicode-range:{ranges(keep)}}}'
        )
    block = "\n".join(
        [
            "/* 솔뫼 김대건체 — 지금 사이트에 쓰인 글자만 담은 작은 파일 */",
            *core_rules,
            "/* 솔뫼 김대건체 — 그 밖의 모든 글자(작은 파일에 없는 글자가 나올 때만 내려받음) */",
            *rules,
            "/* 溫書 두 글자 — Noto Serif KR 에서 덜어 옴 */",
            '@font-face{font-family:"Onseo Hanja";font-weight:500;font-display:block;'
            'src:url(fonts/hanja.woff2) format("woff2");unicode-range:U+66F8,U+6EAB}',
        ]
    )
    css = CSS.read_text(encoding="utf-8")
    pattern = re.compile(r"/\* fonts:start \*/.*?/\* fonts:end \*/", re.S)
    if not pattern.search(css):
        sys.exit("style.css 에서 fonts 구간을 찾지 못했습니다.")
    CSS.write_text(pattern.sub(lambda _: "/* fonts:start */\n" + block + "\n/* fonts:end */", css), encoding="utf-8")
    print("assets/style.css 의 글꼴 구간을 새로 썼습니다.")


if __name__ == "__main__":
    main()
