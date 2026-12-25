# -*- coding: utf-8 -*-
"""Generate README images + animated GIF demos for dsh-paste-as-file.

Renders two sets (zh / en) of:
  docs/img/demo-zh.gif, docs/img/card-zh.png  (hero: paste -> card -> preview/edit)
  docs/img/threshold-zh.gif                   (settings card: threshold + format)
Each GIF is 4-6 frames at ~900ms delay, made of synthetic DSH-GUI screenshots.
"""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import os, math

W, H = 1440, 900
OUT = os.path.join(os.path.dirname(__file__), "docs", "img")
os.makedirs(OUT, exist_ok=True)

# ---------- palette (DeepSeek dark-ish GUI) ----------
BG = (20, 22, 28)
PANEL = (28, 31, 39)
PANEL2 = (36, 40, 50)
BORDER = (52, 58, 72)
TXT = (222, 226, 234)
TXT_DIM = (130, 138, 152)
ACCENT = (77, 132, 255)      # deepseek blue
ACCENT2 = (93, 214, 158)     # success green
CARD_HL = (48, 62, 92)
EDIT_BG = (24, 26, 33)

FONT_MS = r"C:/Windows/Fonts/msyh.ttc"
FONT_MSB = r"C:/Windows/Fonts/msyhbd.ttc"
SEGOE = r"C:/Windows/Fonts/segoeui.ttf"
SEGOEB = r"C:/Windows/Fonts/segoeuib.ttf"
CONSOL = r"C:/Windows/Fonts/consola.ttf"

def F(path, size):
    return ImageFont.truetype(path, size)

def text(d, xy, s, font, fill=TXT, anchor=None):
    d.text(xy, s, font=font, fill=fill, anchor=anchor)

def rounded(d, box, r, fill=None, outline=None, width=1):
    d.rounded_rectangle(box, radius=r, fill=fill, outline=outline, width=width)

def chip(d, xy, label, fg, bg, font, pad=10, h=26, r=13):
    w = d.textlength(label, font=font)
    x, y = xy
    rounded(d, (x, y, x + w + pad * 2, y + h), r, fill=bg)
    text(d, (x + pad, y + h / 2), label, font, fg, anchor="lm")
    return w + pad * 2

# ---------- app chrome ----------
def base_frame():
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    # left sidebar
    d.rectangle((0, 0, 232, H), fill=(16, 18, 23))
    rounded(d, (14, 46, 218, 84), 8, fill=PANEL2)
    text(d, (32, 65), "＋  开启新对话", F(FONT_MS, 15), TXT, anchor="lm")
    for i, s in enumerate(["昨天 · 长文本粘贴测试", "昨天 · 插件调试", "前天 · 会议记录整理"]):
        text(d, (20, 116 + i * 34), s, F(FONT_MS, 13), TXT_DIM)
    d.rectangle((232, 0, W, H), fill=BG)
    # top bar
    text(d, (256, 20), "DeepSeek Harness", F(SEGOEB, 15), TXT)
    for i, (lbl, w) in enumerate([("插件", 1), ("设置", 1)]):
        text(d, (W - 180 + i * 84, 28), lbl, F(FONT_MS, 13), TXT_DIM)
    d.ellipse((W - 44, 18, W - 20, 42), fill=(70, 120, 240))
    text(d, (W - 32, 30), "★", F(FONT_MS, 12), (255, 255, 255), anchor="mm")
    return img

def composer(img, y0=730, card=None, toast=None):
    """Draw the composer area; card = (name, size_kb) file card, toast = (msg, ok)"""
    d = ImageDraw.Draw(img)
    rounded(d, (268, y0, W - 36, H - 26), 16, fill=PANEL, outline=BORDER, width=1)
    if card:
        name, kb = card
        cw = min(W - 320, 420)
        rounded(d, (288, y0 + 14, 288 + cw, y0 + 66), 10, fill=CARD_HL, outline=(90, 120, 190), width=1)
        # paperclip-ish file glyph
        rounded(d, (302, y0 + 26, 326, y0 + 54), 6, fill=(110, 150, 230))
        text(d, (314, y0 + 40), "T", F(SEGOEB, 13), (255, 255, 255), anchor="mm")
        text(d, (340, y0 + 27), name, F(FONT_MS, 13), TXT)
        text(d, (340, y0 + 47), kb, F(FONT_MS, 11), TXT_DIM)
        d.line((288 + cw - 40, y0 + 28, 288 + cw - 24, y0 + 44), fill=TXT_DIM, width=2)
        d.line((288 + cw - 24, y0 + 28, 288 + cw - 40, y0 + 44), fill=TXT_DIM, width=2)
        text(d, (288 + cw - 34, y0 + 66), "移除文件", F(FONT_MS, 11), TXT_DIM)
    else:
        text(d, (292, y0 + 24), "发送消息给 DeepSeek…", F(FONT_MS, 14), TXT_DIM)
    # bottom row icons
    rounded(d, (W - 130, y0 + 96, W - 52, y0 + 132), 10, fill=ACCENT)
    text(d, (W - 91, y0 + 114), "发送", F(FONT_MS, 14), (255, 255, 255), anchor="mm")
    if toast:
        msg, ok = toast
        col = ACCENT2 if ok else (235, 106, 106)
        rounded(d, (292, y0 - 44, 292 + d.textlength(msg, font=F(FONT_MS, 13)) + 36, y0 - 12), 8, fill=(24, 40, 32) if ok else (44, 26, 26), outline=col, width=1)
        text(d, (310, y0 - 28), msg, F(FONT_MS, 13), col, anchor="lm")
    return img

def msg_bubble(img, lines, y0=96):
    """assistant bubble with a file card inside lines: [(name,kb) ...]"""
    d = ImageDraw.Draw(img)
    bw = 760
    rounded(d, (W - 36 - bw, y0, W - 36, y0 + 92 + 64 * len(lines)), 14, fill=(30, 34, 44), outline=BORDER, width=1)
    text(d, (W - 36 - bw + 22, y0 + 16), "已收到附件，开始为你分析内容…", F(FONT_MS, 14), TXT)
    for i, (name, kb) in enumerate(lines):
        cy = y0 + 52 + i * 64
        rounded(d, (W - 36 - bw + 22, cy, W - 36 - bw + 22 + 400, cy + 52), 10, fill=CARD_HL, outline=(90, 120, 190), width=1)
        rounded(d, (W - 36 - bw + 36, cy + 12, W - 36 - bw + 60, cy + 40), 6, fill=(110, 150, 230))
        text(d, (W - 36 - bw + 48, cy + 26), "T", F(SEGOEB, 13), (255, 255, 255), anchor="mm")
        text(d, (W - 36 - bw + 74, cy + 12), name, F(FONT_MS, 13), TXT)
        text(d, (W - 36 - bw + 74, cy + 32), kb, F(FONT_MS, 11), TXT_DIM)
        text(d, (W - 36 - bw + 22 + 400 - 30, cy + 26), "→", F(SEGOE, 15), TXT_DIM, anchor="mm")
    return img

def preview_dialog(img, title, body_lines, editing=False, zh=True):
    """full-screen dim + centered dialog"""
    ov = img.copy()
    ovd = ImageDraw.Draw(ov)
    ovd.rectangle((0, 0, W, H), fill=(0, 0, 0, 0))
    ov = Image.alpha_composite(img.convert("RGBA"), Image.new("RGBA", (W, H), (0, 0, 0, 150))).convert("RGB")
    d = ImageDraw.Draw(ov)
    dw, dh = 900, 560
    x0, y0 = (W - dw) // 2, (H - dh) // 2 - 20
    rounded(d, (x0, y0, x0 + dw, y0 + dh), 14, fill=PANEL, outline=BORDER, width=1)
    if zh:
        t = title
        close, edit, save = "✕", "编辑", "保存"
        esc = "Esc 关闭 · 点击遮罩关闭"
    else:
        t = title
        close, edit, save = "✕", "Edit", "Save"
        esc = "Esc to close · click backdrop to close"
    text(d, (x0 + 24, y0 + 18), t, F(FONT_MSB, 15), TXT)
    d.line((x0 + 20, y0 + 30, x0 + 20 + d.textlength(t, font=F(FONT_MSB, 15)), y0 + 30), fill=ACCENT, width=2)
    text(d, (x0 + dw - 110, y0 + 20), esc, F(FONT_MS, 11), TXT_DIM)
    d.line((x0 + dw - 52, y0 + 16, x0 + dw - 34, y0 + 34), fill=TXT, width=2)
    d.line((x0 + dw - 34, y0 + 16, x0 + dw - 52, y0 + 34), fill=TXT, width=2)
    # body
    if editing:
        rounded(d, (x0 + 24, y0 + 52, x0 + dw - 24, y0 + dh - 76), 8, fill=EDIT_BG, outline=(90, 130, 210), width=1)
    else:
        rounded(d, (x0 + 24, y0 + 52, x0 + dw - 24, y0 + dh - 76), 8, fill=(24, 26, 33), outline=BORDER, width=1)
    bf = body_font(zh)
    y = y0 + 68
    for ln, col in body_lines:
        text(d, (x0 + 40, y), ln, bf, col)
        y += 24
    if editing:
        # blinking cursor
        lw = d.textlength(body_lines[-1][0], font=bf)
        d.line((x0 + 40 + lw, y0 + 68 + 24 * (len(body_lines) - 1) - 2, x0 + 40 + lw, y0 + 68 + 24 * (len(body_lines) - 1) + 16), fill=ACCENT, width=2)
    if editing:
        rounded(d, (x0 + dw - 150, y0 + dh - 58, x0 + dw - 96, y0 + dh - 26), 8, fill=(60, 64, 78))
        text(d, (x0 + dw - 123, y0 + dh - 42), "取消" if zh else "Cancel", F(FONT_MS, 13), TXT, anchor="mm")
        rounded(d, (x0 + dw - 88, y0 + dh - 58, x0 + dw - 24, y0 + dh - 26), 8, fill=ACCENT)
        text(d, (x0 + dw - 56, y0 + dh - 42), save, F(FONT_MS, 13), (255, 255, 255), anchor="mm")
    else:
        rounded(d, (x0 + dw - 88, y0 + dh - 58, x0 + dw - 24, y0 + dh - 26), 8, fill=ACCENT)
        text(d, (x0 + dw - 56, y0 + dh - 42), edit, F(FONT_MS, 13), (255, 255, 255), anchor="mm")
    return ov

def watermark(d, label):
    w = d.textlength(label, font=F(FONT_MS, 12))
    rounded(d, (256, 48, 256 + w + 28, 76), 13, fill=(0, 0, 0))
    d.ellipse((264, 54, 276, 66), fill=(255, 210, 80))
    text(d, (284, 62), label, F(FONT_MS, 12), (255, 210, 80), anchor="lm")

# ---------- ZH frames ----------
LONGTEXT = "会议纪要第一段：本次评审讨论了深地隧道围岩稳定性分析方法，明确了三轴加卸载试验方案与声发射监测布置，要求本周内完成设备标定。\n"
def long_body(n, extra=""):
    return [(("第%03d行：" % i) + LONGTEXT, TXT if i % 3 else TXT_DIM) for i in range(1, n)]

def body_font(zh=True):
    return F(FONT_MS, 14) if zh else F(CONSOL, 14)

def zh_frames():
    frames = []
    # f1: before paste — composer with long text being typed (abbreviated)
    img = base_frame()
    d = ImageDraw.Draw(img)
    # big text blob in composer
    rounded(d, (288, 300, W - 52, 716), 12, fill=(26, 29, 36), outline=BORDER)
    y = 316
    for i in range(15):
        text(d, (304, y), ("第%03d行：" % (i + 1)) + LONGTEXT[:30], F(FONT_MS, 13), TXT if i % 2 else TXT_DIM)
        y += 26
    text(d, (304, y + 6), "▌（已粘贴 21,430 字，仍在输入框里糊成一片…）", F(FONT_MS, 13), (235, 160, 90))
    watermark(d, "粘贴前 · 长文本糊满输入框")
    composer(img)
    frames.append(img)

    # f2: toast + card appears
    img = base_frame()
    msg_bubble(img, [])
    composer(img, card=("会议纪要-20261225-164300.txt", "TXT · 21 KB"), toast=("已转换为附件：会议纪要-20261225-164300.txt", True))
    d = ImageDraw.Draw(img)
    watermark(d, "粘贴瞬间 · 超过 20000 字自动转附件")
    frames.append(img)

    # f3: card hover (hint to click)
    img = base_frame()
    msg_bubble(img, [("会议纪要-20261225-164300.txt", "TXT · 21 KB")])
    composer(img, card=("会议纪要-20261225-164300.txt", "TXT · 21 KB"))
    d = ImageDraw.Draw(img)
    rounded(d, (288, 700, 700, 726), 8, fill=(40, 48, 66))
    text(d, (304, 713), "点击卡片可预览全文（Esc 关闭）", F(FONT_MS, 12), (140, 180, 255), anchor="lm")
    watermark(d, "点击文件卡片 → 全文预览")
    frames.append(img)

    # f4: preview dialog read-only
    img = base_frame()
    msg_bubble(img, [("会议纪要-20261225-164300.txt", "TXT · 21 KB")])
    composer(img)
    img = preview_dialog(img, "会议纪要-20261225-164300.txt", long_body(18))
    d = ImageDraw.Draw(img)
    watermark(d, "全文预览")
    frames.append(img)

    # f5: edit mode
    img = base_frame()
    img = preview_dialog(img, "会议纪要-20261225-164300.txt", long_body(14) + [("※ 已删除第 15 行的过时结论（编辑中…）▌", ACCENT2)])
    d = ImageDraw.Draw(img)
    watermark(d, "点「编辑」直接改正文")
    frames.append(img)

    # f6: saved
    img = base_frame()
    msg_bubble(img, [("会议纪要-20261225-164300.txt", "TXT · 19 KB")])
    composer(img, card=("会议纪要-20261225-164300.txt", "TXT · 19 KB"), toast=("已保存并重新上传（草稿附件已替换）", True))
    d = ImageDraw.Draw(img)
    watermark(d, "保存 · 草稿附件同步替换")
    frames.append(img)
    return frames

def zh_settings_frames():
    frames = []
    img = base_frame()
    d = ImageDraw.Draw(img)
    # right panel: plugin detail page
    x0 = 560
    text(d, (x0, 70), "插件 · dsh-paste-as-file", F(FONT_MSB, 18), TXT)
    text(d, (x0, 100), "超长粘贴自动转附件（网页版 DeepSeek 行为）", F(FONT_MS, 13), TXT_DIM)
    # settings card
    sx, sy = x0, 150
    rounded(d, (sx, sy, sx + 560, sy + 240), 14, fill=PANEL, outline=BORDER, width=1)
    text(d, (sx + 24, sy + 20), "设置", F(FONT_MSB, 14), TXT)
    text(d, (sx + 24, sy + 62), "转换阈值（字符数）", F(FONT_MS, 14), TXT)
    rounded(d, (sx + 200, sy + 46, sx + 380, sy + 80), 8, fill=EDIT_BG, outline=ACCENT, width=2)
    text(d, (sx + 214, sy + 63), "20000", F(CONSOL, 16), TXT, anchor="lm")
    text(d, (sx + 392, sy + 63), "默认 20000 = 网页版", F(FONT_MS, 12), TXT_DIM, anchor="lm")
    text(d, (sx + 24, sy + 122), "附件格式", F(FONT_MS, 14), TXT)
    # format toggle txt | md
    rounded(d, (sx + 200, sy + 106, sx + 280, sy + 138), 8, fill=ACCENT)
    text(d, (sx + 240, sy + 122), "txt", F(CONSOL, 14), (255, 255, 255), anchor="mm")
    rounded(d, (sx + 284, sy + 106, sx + 364, sy + 138), 8, fill=PANEL2)
    text(d, (sx + 324, sy + 122), "md", F(CONSOL, 14), TXT_DIM, anchor="mm")
    text(d, (sx + 24, sy + 180), "Shift + 粘贴 = 始终插入纯文本原文", F(FONT_MS, 13), (150, 190, 140))
    text(d, (sx + 24, sy + 208), "改动即时生效，无需重启会话", F(FONT_MS, 12), TXT_DIM)
    watermark(d, "阈值 / 格式在插件设置页调整")
    composer(img)
    frames.append(img)

    img2 = img.copy()
    d = ImageDraw.Draw(img2)
    # changed threshold + md selected
    rounded(d, (sx + 200, sy + 46, sx + 380, sy + 80), 8, fill=EDIT_BG, outline=ACCENT, width=2)
    d.rectangle((sx + 202, sy + 48, sx + 378, sy + 78), fill=EDIT_BG)
    text(d, (sx + 214, sy + 63), "5000", F(CONSOL, 16), ACCENT, anchor="lm")
    text(d, (sx + 392, sy + 63), "已改为 5000", F(FONT_MS, 12), ACCENT2, anchor="lm")
    d.rectangle((sx + 200, sy + 106, sx + 280, sy + 138), fill=(26, 28, 36))
    text(d, (sx + 240, sy + 122), "txt", F(CONSOL, 14), TXT_DIM, anchor="mm")
    rounded(d, (sx + 284, sy + 106, sx + 364, sy + 138), 8, fill=ACCENT)
    text(d, (sx + 324, sy + 122), "md", F(CONSOL, 14), (255, 255, 255), anchor="mm")
    watermark(d, "阈值改 5000 · 格式切 md")
    frames.append(img2)
    return frames

# ---------- EN frames ----------
def en_base():
    img = base_frame()
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, 232, H), fill=(16, 18, 23))
    rounded(d, (14, 46, 218, 84), 8, fill=PANEL2)
    text(d, (30, 65), "＋  New chat", F(SEGOEB, 15), TXT, anchor="lm")
    for i, s in enumerate(["Yesterday · long paste test", "Yesterday · plugin debug", "Mon · meeting notes"]):
        text(d, (20, 116 + i * 34), s, F(SEGOE, 12), TXT_DIM)
    text(d, (256, 20), "DeepSeek Harness", F(SEGOEB, 15), TXT)
    for i, lbl in enumerate(["Plugins", "Settings"]):
        text(d, (W - 200 + i * 90, 28), lbl, F(SEGOE, 13), TXT_DIM)
    return img

def en_composer(img, y0=730, card=None, toast=None):
    d = ImageDraw.Draw(img)
    rounded(d, (268, y0, W - 36, H - 26), 16, fill=PANEL, outline=BORDER, width=1)
    if card:
        name, kb = card
        cw = min(W - 320, 460)
        rounded(d, (288, y0 + 14, 288 + cw, y0 + 66), 10, fill=CARD_HL, outline=(90, 120, 190), width=1)
        rounded(d, (302, y0 + 26, 326, y0 + 54), 6, fill=(110, 150, 230))
        text(d, (314, y0 + 40), "T", F(SEGOEB, 13), (255, 255, 255), anchor="mm")
        text(d, (340, y0 + 27), name, F(SEGOE, 12), TXT)
        text(d, (340, y0 + 47), kb, F(SEGOE, 11), TXT_DIM)
        d.line((288 + cw - 40, y0 + 28, 288 + cw - 24, y0 + 44), fill=TXT_DIM, width=2)
        d.line((288 + cw - 24, y0 + 28, 288 + cw - 40, y0 + 44), fill=TXT_DIM, width=2)
        text(d, (288 + cw - 34, y0 + 66), "Remove file", F(SEGOE, 11), TXT_DIM)
    else:
        text(d, (292, y0 + 24), "Send a message to DeepSeek…", F(SEGOE, 14), TXT_DIM)
    rounded(d, (W - 130, y0 + 96, W - 52, y0 + 132), 10, fill=ACCENT)
    text(d, (W - 91, y0 + 114), "Send", F(SEGOEB, 13), (255, 255, 255), anchor="mm")
    if toast:
        msg, ok = toast
        col = ACCENT2 if ok else (235, 106, 106)
        rounded(d, (292, y0 - 44, 292 + d.textlength(msg, font=F(SEGOE, 12)) + 36, y0 - 12), 8, fill=(24, 40, 32) if ok else (44, 26, 26), outline=col, width=1)
        text(d, (310, y0 - 28), msg, F(SEGOE, 12), col, anchor="lm")
    return img

def en_msg(img, lines, y0=96):
    d = ImageDraw.Draw(img)
    bw = 760
    rounded(d, (W - 36 - bw, y0, W - 36, y0 + 92 + 64 * len(lines)), 14, fill=(30, 34, 44), outline=BORDER, width=1)
    text(d, (W - 36 - bw + 22, y0 + 16), "Attachment received — analyzing the content…", F(SEGOE, 13), TXT)
    for i, (name, kb) in enumerate(lines):
        cy = y0 + 52 + i * 64
        rounded(d, (W - 36 - bw + 22, cy, W - 36 - bw + 22 + 400, cy + 52), 10, fill=CARD_HL, outline=(90, 120, 190), width=1)
        rounded(d, (W - 36 - bw + 36, cy + 12, W - 36 - bw + 60, cy + 40), 6, fill=(110, 150, 230))
        text(d, (W - 36 - bw + 48, cy + 26), "T", F(SEGOEB, 13), (255, 255, 255), anchor="mm")
        text(d, (W - 36 - bw + 74, cy + 12), name, F(SEGOE, 12), TXT)
        text(d, (W - 36 - bw + 74, cy + 32), kb, F(SEGOE, 11), TXT_DIM)
        text(d, (W - 36 - bw + 22 + 400 - 30, cy + 26), "→", F(SEGOE, 15), TXT_DIM, anchor="mm")
    return img

ELONG = "Meeting minutes: reviewed the deep-tunnel rock stability methods, agreed on triaxial tests and AE monitoring, calibration due this week.\n"
def en_body(n):
    return [(("line %03d: " % i) + ELONG[:44], TXT if i % 3 else TXT_DIM) for i in range(1, n)]

def en_frames():
    frames = []
    img = en_base()
    d = ImageDraw.Draw(img)
    rounded(d, (288, 300, W - 52, 716), 12, fill=(26, 29, 36), outline=BORDER)
    y = 316
    for i in range(15):
        text(d, (304, y), ("line %03d: " % (i + 1)) + ELONG[:44], F(CONSOL, 13), TXT if i % 2 else TXT_DIM)
        y += 26
    text(d, (304, y + 6), "▌ 21,430 chars pasted, still flooding the input box…", F(SEGOE, 13), (235, 160, 90))
    watermark(d, "Before paste · walls of text")
    en_composer(img)
    frames.append(img)

    img = en_base()
    en_msg(img, [])
    en_composer(img, card=("meeting-notes-20261225.txt", "TXT · 21 KB"), toast=("Converted to attachment: meeting-notes-20261225.txt", True))
    d = ImageDraw.Draw(img)
    watermark(d, "On paste · over 20,000 chars → file")
    frames.append(img)

    img = en_base()
    en_msg(img, [("meeting-notes-20261225.txt", "TXT · 21 KB")])
    en_composer(img, card=("meeting-notes-20261225.txt", "TXT · 21 KB"))
    d = ImageDraw.Draw(img)
    rounded(d, (288, 700, 720, 726), 8, fill=(40, 48, 66))
    text(d, (304, 713), "Click the card for a full-text preview (Esc to close)", F(SEGOE, 12), (140, 180, 255), anchor="lm")
    watermark(d, "Click the card → preview")
    frames.append(img)

    img = en_base()
    en_msg(img, [("meeting-notes-20261225.txt", "TXT · 21 KB")])
    en_composer(img)
    img = preview_dialog(img, "meeting-notes-20261225.txt", en_body(18), zh=False)
    d = ImageDraw.Draw(img)
    watermark(d, "Full-text preview")
    frames.append(img)

    img = en_base()
    img = preview_dialog(img, "meeting-notes-20261225.txt", en_body(14) + [("※ removed the outdated conclusion (editing…) ▌", ACCENT2)], editing=True, zh=False)
    d = ImageDraw.Draw(img)
    watermark(d, "Hit Edit to change the text")
    frames.append(img)

    img = en_base()
    en_msg(img, [("meeting-notes-20261225.txt", "TXT · 19 KB")])
    en_composer(img, card=("meeting-notes-20261225.txt", "TXT · 19 KB"), toast=("Saved and re-uploaded (draft replaced)", True))
    d = ImageDraw.Draw(img)
    watermark(d, "Save · the draft attachment is swapped")
    frames.append(img)
    return frames

def en_settings_frames():
    frames = []
    img = en_base()
    d = ImageDraw.Draw(img)
    x0 = 560
    text(d, (x0, 70), "Plugin · dsh-paste-as-file", F(SEGOEB, 17), TXT)
    text(d, (x0, 100), "Long pastes become .txt/.md attachments (DeepSeek Web style)", F(SEGOE, 13), TXT_DIM)
    sx, sy = x0, 150
    rounded(d, (sx, sy, sx + 560, sy + 240), 14, fill=PANEL, outline=BORDER, width=1)
    text(d, (sx + 24, sy + 20), "Settings", F(SEGOEB, 14), TXT)
    text(d, (sx + 24, sy + 62), "Threshold (characters)", F(SEGOE, 13), TXT)
    rounded(d, (sx + 200, sy + 46, sx + 380, sy + 80), 8, fill=EDIT_BG, outline=ACCENT, width=2)
    text(d, (sx + 214, sy + 63), "20000", F(CONSOL, 16), TXT, anchor="lm")
    text(d, (sx + 392, sy + 63), "default = DeepSeek Web", F(SEGOE, 11), TXT_DIM, anchor="lm")
    text(d, (sx + 24, sy + 122), "Attachment format", F(SEGOE, 13), TXT)
    rounded(d, (sx + 200, sy + 106, sx + 280, sy + 138), 8, fill=ACCENT)
    text(d, (sx + 240, sy + 122), "txt", F(CONSOL, 14), (255, 255, 255), anchor="mm")
    rounded(d, (sx + 284, sy + 106, sx + 364, sy + 138), 8, fill=PANEL2)
    text(d, (sx + 324, sy + 122), "md", F(CONSOL, 14), TXT_DIM, anchor="mm")
    text(d, (sx + 24, sy + 180), "Shift + Paste = always insert the raw text", F(SEGOE, 12), (150, 190, 140))
    text(d, (sx + 24, sy + 208), "Changes take effect immediately, no reload needed", F(SEGOE, 11), TXT_DIM)
    watermark(d, "Threshold / format on the plugin page")
    en_composer(img)
    frames.append(img)

    img2 = img.copy()
    d = ImageDraw.Draw(img2)
    d.rectangle((sx + 202, sy + 48, sx + 378, sy + 78), fill=EDIT_BG)
    text(d, (sx + 214, sy + 63), "5000", F(CONSOL, 16), ACCENT, anchor="lm")
    text(d, (sx + 392, sy + 63), "changed to 5000", F(SEGOE, 11), ACCENT2, anchor="lm")
    d.rectangle((sx + 200, sy + 106, sx + 280, sy + 138), fill=(26, 28, 36))
    text(d, (sx + 240, sy + 122), "txt", F(CONSOL, 14), TXT_DIM, anchor="mm")
    rounded(d, (sx + 284, sy + 106, sx + 364, sy + 138), 8, fill=ACCENT)
    text(d, (sx + 324, sy + 122), "md", F(CONSOL, 14), (255, 255, 255), anchor="mm")
    watermark(d, "Threshold 5000 · format md")
    frames.append(img2)
    return frames

def save_gif(frames, path, fps_ms=1100, scale=0.5):
    w, h = int(W * scale), int(H * scale)
    small = [f.resize((w, h), Image.LANCZOS) for f in frames]
    small[0].save(path, save_all=True, append_images=small[1:], duration=fps_ms, loop=0, optimize=True)
    print("GIF", path, len(small), "frames", os.path.getsize(path) // 1024, "KB")

def save_png(img, path):
    img.save(path, optimize=True)
    print("PNG", path, os.path.getsize(path) // 1024, "KB")

if __name__ == "__main__":
    zf = zh_frames()
    save_gif(zf, os.path.join(OUT, "demo-zh.gif"))
    save_png(zf[1], os.path.join(OUT, "card-zh.png"))
    sf = zh_settings_frames()
    save_gif(sf, os.path.join(OUT, "threshold-zh.gif"), fps_ms=1500)
    ef = en_frames()
    save_gif(ef, os.path.join(OUT, "demo-en.gif"))
    save_png(ef[1], os.path.join(OUT, "card-en.png"))
    esf = en_settings_frames()
    save_gif(esf, os.path.join(OUT, "threshold-en.gif"), fps_ms=1500)
