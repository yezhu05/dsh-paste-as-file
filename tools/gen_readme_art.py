# -*- coding: utf-8 -*-
"""Generate README images + animated GIF demos for dsh-paste-as-file.

All artwork uses a LIGHT (white) theme, matching the user's request.

Outputs (zh / en pairs):
  docs/img/demo-zh.gif, demo-en.gif        paste -> card -> preview -> edit -> save
  docs/img/threshold-zh.gif, threshold-en.gif   settings: threshold + format
  docs/img/escape-zh.gif, escape-en.gif    Shift+paste inserts raw text
  docs/img/card-zh.png, card-en.png        converted attachment card
  docs/img/features-zh.png, features-en.png  3-panel feature overview
Generator: tools/gen_readme_art.py (Pillow).
"""
from PIL import Image, ImageDraw, ImageFont
import os

W, H = 1440, 900
OUT = os.path.join(os.path.dirname(__file__), "docs", "img")
os.makedirs(OUT, exist_ok=True)

# ---------- palette (light GUI) ----------
BG = (244, 245, 248)
SIDEBAR = (228, 231, 237)
PANEL = (255, 255, 255)
PANEL2 = (238, 240, 245)
BORDER = (214, 218, 226)
TXT = (33, 37, 43)
TXT_DIM = (122, 130, 142)
ACCENT = (77, 110, 240)
ACCENT2 = (28, 158, 104)
CARD_BG = (234, 241, 255)
CARD_BR = (130, 160, 225)
EDIT_BG = (252, 253, 255)
GLYPH = (110, 150, 230)
AVATAR = (77, 110, 240)
TOAST_OK_BG = (232, 247, 238)
TOAST_ERR_BG = (250, 235, 235)
ERR = (214, 69, 69)
ORANGE = (200, 120, 30)
HINT_GREEN = (34, 139, 84)
TIP_BG = (235, 240, 252)
TIP_TX = (60, 100, 220)
CANCEL_BG = (225, 228, 235)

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

def watermark(d, label):
    w = d.textlength(label, font=F(FONT_MS, 12))
    rounded(d, (256, 48, 256 + w + 28, 76), 13, fill=(33, 37, 43))
    d.ellipse((264, 54, 276, 66), fill=(255, 210, 80))
    text(d, (284, 62), label, F(FONT_MS, 12), (255, 214, 64), anchor="lm")

# ---------- shared chrome (light) ----------
def chrome(sidebar_items, item_font, top_right, top_font, title_font):
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, 232, H), fill=SIDEBAR)
    rounded(d, (14, 46, 218, 84), 8, fill=PANEL, outline=BORDER)
    d.line((24, 56, 24, 74), fill=TXT, width=2)
    text(d, (34, 65), sidebar_items[0], item_font, TXT, anchor="lm")
    for i, s in enumerate(sidebar_items[1:]):
        text(d, (20, 116 + i * 34), s, item_font, TXT_DIM)
    d.rectangle((232, 0, W, H), fill=BG)
    text(d, (256, 20), "DeepSeek Harness", title_font, TXT)
    for i, lbl in enumerate(top_right):
        text(d, (W - 200 + i * 90, 28), lbl, top_font, TXT_DIM)
    d.ellipse((W - 44, 18, W - 20, 42), fill=AVATAR)
    text(d, (W - 32, 30), "★", F(FONT_MS, 12), (255, 255, 255), anchor="mm")
    return img

def zh_chrome():
    return chrome(["+  开启新对话", "昨天 · 长文本粘贴测试", "昨天 · 插件调试", "前天 · 会议记录整理"],
                  F(FONT_MS, 13), ["插件", "设置"], F(FONT_MS, 13), F(SEGOEB, 15))

def en_chrome():
    return chrome(["+  New chat", "Yesterday · long paste test", "Yesterday · plugin debug", "Mon · meeting notes"],
                  F(SEGOE, 12), ["Plugins", "Settings"], F(SEGOE, 13), F(SEGOEB, 15))

def composer_box(d, y0=730):
    rounded(d, (268, y0, W - 36, H - 26), 16, fill=PANEL, outline=BORDER, width=1)

def send_btn(d, y0=730, label="发送", font=None):
    rounded(d, (W - 130, y0 + 96, W - 52, y0 + 132), 10, fill=ACCENT)
    text(d, (W - 91, y0 + 114), label, font or F(FONT_MS, 14), (255, 255, 255), anchor="mm")

def file_card(d, x, y, name, kb, w=420, name_font=None, kb_font=None, close=True, close_label=None):
    rounded(d, (x, y, x + w, y + 52), 10, fill=CARD_BG, outline=CARD_BR, width=1)
    rounded(d, (x + 14, y + 12, x + 38, y + 40), 6, fill=GLYPH)
    text(d, (x + 26, y + 26), "T", F(SEGOEB, 13), (255, 255, 255), anchor="mm")
    text(d, (x + 52, y + 11), name, name_font or F(FONT_MS, 13), TXT)
    text(d, (x + 52, y + 31), kb, kb_font or F(FONT_MS, 11), TXT_DIM)
    if close:
        cx, cy = x + w - 32, y + 26
        d.line((cx - 8, cy - 8, cx + 8, cy + 8), fill=TXT_DIM, width=2)
        d.line((cx + 8, cy - 8, cx - 8, cy + 8), fill=TXT_DIM, width=2)
        if close_label:
            text(d, (cx + 2, y + 56), close_label, F(FONT_MS, 11) if name_font is None else F(SEGOE, 11), TXT_DIM, anchor="mm")

def toast(d, x, y, msg, ok, font):
    col = ACCENT2 if ok else ERR
    bg = TOAST_OK_BG if ok else TOAST_ERR_BG
    w = d.textlength(msg, font=font)
    rounded(d, (x, y, x + w + 36, y + 32), 8, fill=bg, outline=col, width=1)
    text(d, (x + 18, y + 16), msg, font, col, anchor="lm")

# ---------- ZH frames ----------
LONGTEXT = "会议纪要第一段：本次评审讨论了深地隧道围岩稳定性分析方法，明确了三轴加卸载试验方案与声发射监测布置，要求本周内完成设备标定。\n"

def zh_long_body(n):
    return [(("第%03d行：" % i) + LONGTEXT, TXT if i % 3 else TXT_DIM) for i in range(1, n)]

def zh_frames():
    frames = []
    img = zh_chrome(); d = ImageDraw.Draw(img)
    rounded(d, (288, 300, W - 52, 716), 12, fill=PANEL, outline=BORDER)
    y = 316
    for i in range(15):
        text(d, (304, y), ("第%03d行：" % (i + 1)) + LONGTEXT[:30], F(FONT_MS, 13), TXT if i % 2 else TXT_DIM)
        y += 26
    text(d, (304, y + 6), "▌（已粘贴 21,430 字，仍在输入框里糊成一片…）", F(FONT_MS, 13), ORANGE)
    watermark(d, "粘贴前 · 长文本糊满输入框")
    composer_box(d)
    text(d, (292, 754), "发送消息给 DeepSeek…", F(FONT_MS, 14), TXT_DIM)
    send_btn(d)
    frames.append(img)

    img = zh_chrome(); d = ImageDraw.Draw(img)
    rounded(d, (W - 796, 96, W - 36, 188), 14, fill=PANEL, outline=BORDER)
    text(d, (W - 774, 112), "已收到附件，开始为你分析内容…", F(FONT_MS, 14), TXT)
    composer_box(d)
    file_card(d, 288, 744, "会议纪要-20261225-164300.txt", "TXT · 21 KB")
    send_btn(d)
    toast(d, 292, 686, "已转换为附件 会议纪要-20261225-164300.txt（21430 字）", True, F(FONT_MS, 13))
    watermark(d, "粘贴瞬间 · 超过 20000 字自动转附件")
    frames.append(img)

    img = zh_chrome(); d = ImageDraw.Draw(img)
    rounded(d, (W - 796, 96, W - 36, 252), 14, fill=PANEL, outline=BORDER)
    text(d, (W - 774, 112), "已收到附件，开始为你分析内容…", F(FONT_MS, 14), TXT)
    file_card(d, W - 774, 144, "会议纪要-20261225-164300.txt", "TXT · 21 KB", w=400)
    composer_box(d)
    file_card(d, 288, 744, "会议纪要-20261225-164300.txt", "TXT · 21 KB")
    rounded(d, (288, 812, 640, 838), 8, fill=TIP_BG)
    text(d, (304, 825), "点击卡片可预览全文（Esc 关闭）", F(FONT_MS, 12), TIP_TX, anchor="lm")
    send_btn(d)
    watermark(d, "点击文件卡片 → 全文预览")
    frames.append(img)

    img = zh_chrome(); d = ImageDraw.Draw(img)
    rounded(d, (W - 796, 96, W - 36, 252), 14, fill=PANEL, outline=BORDER)
    text(d, (W - 774, 112), "已收到附件，开始为你分析内容…", F(FONT_MS, 14), TXT)
    file_card(d, W - 774, 144, "会议纪要-20261225-164300.txt", "TXT · 21 KB", w=400)
    composer_box(d)
    send_btn(d)
    img = light_dialog(img, "会议纪要-20261225-164300.txt", zh_long_body(17), editing=False, zh=True)
    watermark(ImageDraw.Draw(img), "全文预览")
    frames.append(img)

    img = zh_chrome(); d = ImageDraw.Draw(img)
    img = light_dialog(img, "会议纪要-20261225-164300.txt",
                       zh_long_body(13) + [("※ 已删除第 14 行的过时结论（编辑中…）▌", ACCENT2)],
                       editing=True, zh=True)
    watermark(ImageDraw.Draw(img), "点「编辑」直接改正文")
    frames.append(img)

    img = zh_chrome(); d = ImageDraw.Draw(img)
    rounded(d, (W - 796, 96, W - 36, 188), 14, fill=PANEL, outline=BORDER)
    text(d, (W - 774, 112), "已收到附件，开始为你分析内容…", F(FONT_MS, 14), TXT)
    composer_box(d)
    file_card(d, 288, 744, "会议纪要-20261225-164300.txt", "TXT · 19 KB")
    send_btn(d)
    toast(d, 292, 686, "已保存修改，并替换为编辑后的附件", True, F(FONT_MS, 13))
    watermark(d, "保存 · 草稿附件同步替换")
    frames.append(img)
    return frames

def light_dialog(img, title, body_lines, editing=False, zh=True):
    ov = Image.alpha_composite(img.convert("RGBA"), Image.new("RGBA", (W, H), (15, 18, 25, 110))).convert("RGB")
    d = ImageDraw.Draw(ov)
    dw, dh = 900, 560
    x0, y0 = (W - dw) // 2, (H - dh) // 2 - 20
    rounded(d, (x0, y0, x0 + dw, y0 + dh), 14, fill=PANEL, outline=BORDER, width=1)
    if zh:
        close_esc = "Esc 关闭 · 点击遮罩关闭"
        cancel, save, edit = "取消", "保存", "编辑"
        saving = "保存中…"
        will_rep = " · 保存后会替换待发送的附件"
        local_only = " · 已发送的消息无法改动，仅修改本地预览"
        ed_hint = " · 可编辑"
        chars = lambda n: str(n) + " 字"
    else:
        close_esc = "Esc to close · click backdrop to close"
        cancel, save, edit = "Cancel", "Save", "Edit"
        saving = "Saving…"
        will_rep = " · saving replaces the pending draft attachment"
        local_only = " · sent messages cannot be changed; local preview only"
        ed_hint = " · editable"
        chars = lambda n: str(n) + " chars"
    text(d, (x0 + 24, y0 + 18), title, F(FONT_MSB, 15), TXT)
    d.line((x0 + 20, y0 + 30, x0 + 20 + d.textlength(title, font=F(FONT_MSB, 15)), y0 + 30), fill=ACCENT, width=2)
    text(d, (x0 + dw - 230, y0 + 20), close_esc, F(FONT_MS, 11) if zh else F(SEGOE, 11), TXT_DIM)
    cx, cy = x0 + dw - 43, y0 + 25
    d.line((cx - 9, cy - 9, cx + 9, cy + 9), fill=TXT, width=2)
    d.line((cx + 9, cy - 9, cx - 9, cy + 9), fill=TXT, width=2)
    rounded(d, (x0 + 24, y0 + 52, x0 + dw - 24, y0 + dh - 76), 8,
            fill=EDIT_BG if editing else (250, 251, 253),
            outline=CARD_BR if editing else BORDER, width=2 if editing else 1)
    bf = F(FONT_MS, 14) if zh else F(CONSOL, 14)
    y = y0 + 68
    for ln, col in body_lines:
        text(d, (x0 + 40, y), ln, bf, col)
        y += 24
    if editing:
        lw = d.textlength(body_lines[-1][0], font=bf)
        ly = y0 + 68 + 24 * (len(body_lines) - 1)
        d.line((x0 + 40 + lw, ly - 2, x0 + 40 + lw, ly + 16), fill=ACCENT, width=2)
        rounded(d, (x0 + dw - 150, y0 + dh - 58, x0 + dw - 96, y0 + dh - 26), 8, fill=CANCEL_BG)
        text(d, (x0 + dw - 123, y0 + dh - 42), cancel, F(FONT_MS, 13) if zh else F(SEGOE, 13), TXT, anchor="mm")
        rounded(d, (x0 + dw - 88, y0 + dh - 58, x0 + dw - 24, y0 + dh - 26), 8, fill=ACCENT)
        text(d, (x0 + dw - 56, y0 + dh - 42), save, F(FONT_MS, 13) if zh else F(SEGOEB, 13), (255, 255, 255), anchor="mm")
        info = chars(len(body_lines[-1][0]) * 37) + will_rep
        text(d, (x0 + 24, y0 + dh - 44), info, F(FONT_MS, 12) if zh else F(SEGOE, 12), TXT_DIM, anchor="lm")
    else:
        rounded(d, (x0 + dw - 88, y0 + dh - 58, x0 + dw - 24, y0 + dh - 26), 8, fill=ACCENT)
        text(d, (x0 + dw - 56, y0 + dh - 42), edit, F(FONT_MS, 13) if zh else F(SEGOEB, 13), (255, 255, 255), anchor="mm")
        text(d, (x0 + 24, y0 + dh - 44), chars(20000) + ed_hint, F(FONT_MS, 12) if zh else F(SEGOE, 12), TXT_DIM, anchor="lm")
    return ov

def zh_settings_frames():
    frames = []
    img = zh_chrome(); d = ImageDraw.Draw(img)
    x0 = 560
    text(d, (x0, 70), "插件 · dsh-paste-as-file", F(FONT_MSB, 18), TXT)
    text(d, (x0, 100), "超长粘贴自动转附件（网页版 DeepSeek 行为）", F(FONT_MS, 13), TXT_DIM)
    sx, sy = x0, 150
    rounded(d, (sx, sy, sx + 560, sy + 240), 14, fill=PANEL, outline=BORDER, width=1)
    text(d, (sx + 24, sy + 20), "设置", F(FONT_MSB, 14), TXT)
    text(d, (sx + 24, sy + 63), "转换阈值（字符数）", F(FONT_MS, 14), TXT)
    rounded(d, (sx + 200, sy + 46, sx + 380, sy + 80), 8, fill=EDIT_BG, outline=ACCENT, width=2)
    text(d, (sx + 214, sy + 63), "20000", F(CONSOL, 16), TXT, anchor="lm")
    text(d, (sx + 392, sy + 63), "默认 20000 = 网页版", F(FONT_MS, 12), TXT_DIM, anchor="lm")
    text(d, (sx + 24, sy + 122), "附件格式", F(FONT_MS, 14), TXT)
    rounded(d, (sx + 200, sy + 106, sx + 280, sy + 138), 8, fill=ACCENT)
    text(d, (sx + 240, sy + 122), "txt", F(CONSOL, 14), (255, 255, 255), anchor="mm")
    rounded(d, (sx + 284, sy + 106, sx + 364, sy + 138), 8, fill=PANEL2, outline=BORDER)
    text(d, (sx + 324, sy + 122), "md", F(CONSOL, 14), TXT_DIM, anchor="mm")
    text(d, (sx + 24, sy + 180), "Shift + 粘贴 = 始终插入纯文本原文", F(FONT_MS, 13), HINT_GREEN)
    text(d, (sx + 24, sy + 208), "改动即时生效，无需重启会话", F(FONT_MS, 12), TXT_DIM)
    watermark(d, "阈值 / 格式在插件设置页调整")
    composer_box(d)
    text(d, (292, 754), "发送消息给 DeepSeek…", F(FONT_MS, 14), TXT_DIM)
    send_btn(d)
    frames.append(img)

    img2 = img.copy(); d = ImageDraw.Draw(img2)
    d.rectangle((sx + 202, sy + 48, sx + 378, sy + 78), fill=EDIT_BG)
    text(d, (sx + 214, sy + 63), "5000", F(CONSOL, 16), ACCENT, anchor="lm")
    text(d, (sx + 392, sy + 63), "已改为 5000", F(FONT_MS, 12), ACCENT2, anchor="lm")
    d.rectangle((sx + 200, sy + 106, sx + 280, sy + 138), fill=PANEL, outline=BORDER)
    text(d, (sx + 240, sy + 122), "txt", F(CONSOL, 14), TXT_DIM, anchor="mm")
    rounded(d, (sx + 284, sy + 106, sx + 364, sy + 138), 8, fill=ACCENT)
    text(d, (sx + 324, sy + 122), "md", F(CONSOL, 14), (255, 255, 255), anchor="mm")
    watermark(d, "阈值改 5000 · 格式切 md")
    frames.append(img2)
    return frames

def zh_escape_frames():
    frames = []
    img = zh_chrome(); d = ImageDraw.Draw(img)
    rounded(d, (288, 380, W - 52, 660), 12, fill=PANEL, outline=BORDER)
    text(d, (304, 400), "按住 Shift 再按 Ctrl+V —— 粘贴的原文直接进入输入框：", F(FONT_MS, 14), TXT)
    y = 432
    for i in range(7):
        text(d, (304, y), ("第%03d行：" % (i + 1)) + LONGTEXT[:30], F(FONT_MS, 13), TXT if i % 2 else TXT_DIM)
        y += 26
    watermark(d, "Shift + 粘贴 · 保留纯文本原文")
    composer_box(d)
    rounded(d, (288, 744, 900, 790), 10, fill=CARD_BG, outline=CARD_BR)
    text(d, (304, 767), "⇧ Shift 已按下 —— 本次粘贴不做转换", F(FONT_MS, 13), TIP_TX, anchor="lm")
    send_btn(d)
    frames.append(img)

    img2 = zh_chrome(); d = ImageDraw.Draw(img2)
    composer_box(d)
    y = 744
    for i in range(1):
        pass
    text(d, (292, 748), "第001行：" + LONGTEXT[:38], F(FONT_MS, 13), TXT)
    text(d, (292, 748), "", F(FONT_MS, 13), TXT)
    # show raw text overflowing into composer area
    d.rectangle((288, 340, W - 52, 716), fill=PANEL, outline=BORDER)
    y = 356
    for i in range(13):
        text(d, (304, y), ("第%03d行：" % (i + 1)) + LONGTEXT[:30], F(FONT_MS, 13), TXT if i % 2 else TXT_DIM)
        y += 26
    text(d, (304, y + 4), "▌ 原文完整保留在输入框里，可继续编辑后直接发送", F(FONT_MS, 13), HINT_GREEN)
    watermark(d, "粘贴后 · 原文未转附件")
    composer_box(d)
    send_btn(d)
    frames.append(img2)
    return frames

# ---------- EN frames ----------
ELONG = "Meeting minutes: reviewed the deep-tunnel rock stability methods, agreed on triaxial tests and AE monitoring, calibration due this week.\n"

def en_long_body(n):
    return [(("line %03d: " % i) + ELONG[:44], TXT if i % 3 else TXT_DIM) for i in range(1, n)]

def en_frames():
    frames = []
    img = en_chrome(); d = ImageDraw.Draw(img)
    rounded(d, (288, 300, W - 52, 716), 12, fill=PANEL, outline=BORDER)
    y = 316
    for i in range(15):
        text(d, (304, y), ("line %03d: " % (i + 1)) + ELONG[:44], F(CONSOL, 13), TXT if i % 2 else TXT_DIM)
        y += 26
    text(d, (304, y + 6), "▌ 21,430 chars pasted, still flooding the input box…", F(SEGOE, 13), ORANGE)
    watermark(d, "Before paste · walls of text")
    composer_box(d)
    text(d, (292, 754), "Send a message to DeepSeek…", F(SEGOE, 14), TXT_DIM)
    send_btn(d, label="Send", font=F(SEGOEB, 13))
    frames.append(img)

    img = en_chrome(); d = ImageDraw.Draw(img)
    rounded(d, (W - 796, 96, W - 36, 188), 14, fill=PANEL, outline=BORDER)
    text(d, (W - 774, 112), "Attachment received — analyzing the content…", F(SEGOE, 13), TXT)
    composer_box(d)
    file_card(d, 288, 744, "meeting-notes-20261225.txt", "TXT · 21 KB", w=460, name_font=F(SEGOE, 12), kb_font=F(SEGOE, 11))
    send_btn(d, label="Send", font=F(SEGOEB, 13))
    toast(d, 292, 686, "Converted to attachment: meeting-notes-20261225.txt (21430 chars)", True, F(SEGOE, 12))
    watermark(d, "On paste · over 20,000 chars → file")
    frames.append(img)

    img = en_chrome(); d = ImageDraw.Draw(img)
    rounded(d, (W - 796, 96, W - 36, 252), 14, fill=PANEL, outline=BORDER)
    text(d, (W - 774, 112), "Attachment received — analyzing the content…", F(SEGOE, 13), TXT)
    file_card(d, W - 774, 144, "meeting-notes-20261225.txt", "TXT · 21 KB", w=400, name_font=F(SEGOE, 12), kb_font=F(SEGOE, 11))
    composer_box(d)
    file_card(d, 288, 744, "meeting-notes-20261225.txt", "TXT · 21 KB", w=460, name_font=F(SEGOE, 12), kb_font=F(SEGOE, 11))
    rounded(d, (288, 812, 760, 838), 8, fill=TIP_BG)
    text(d, (304, 825), "Click the card for a full-text preview (Esc to close)", F(SEGOE, 12), TIP_TX, anchor="lm")
    send_btn(d, label="Send", font=F(SEGOEB, 13))
    watermark(d, "Click the card → preview")
    frames.append(img)

    img = en_chrome(); d = ImageDraw.Draw(img)
    rounded(d, (W - 796, 96, W - 36, 252), 14, fill=PANEL, outline=BORDER)
    text(d, (W - 774, 112), "Attachment received — analyzing the content…", F(SEGOE, 13), TXT)
    file_card(d, W - 774, 144, "meeting-notes-20261225.txt", "TXT · 21 KB", w=400, name_font=F(SEGOE, 12), kb_font=F(SEGOE, 11))
    composer_box(d)
    send_btn(d, label="Send", font=F(SEGOEB, 13))
    img = light_dialog(img, "meeting-notes-20261225.txt", en_long_body(17), editing=False, zh=False)
    watermark(ImageDraw.Draw(img), "Full-text preview")
    frames.append(img)

    img = en_chrome()
    img = light_dialog(img, "meeting-notes-20261225.txt",
                       en_long_body(13) + [("※ removed the outdated conclusion (editing…) ▌", ACCENT2)],
                       editing=True, zh=False)
    watermark(ImageDraw.Draw(img), "Hit Edit to change the text")
    frames.append(img)

    img = en_chrome(); d = ImageDraw.Draw(img)
    rounded(d, (W - 796, 96, W - 36, 188), 14, fill=PANEL, outline=BORDER)
    text(d, (W - 774, 112), "Attachment received — analyzing the content…", F(SEGOE, 13), TXT)
    composer_box(d)
    file_card(d, 288, 744, "meeting-notes-20261225.txt", "TXT · 19 KB", w=460, name_font=F(SEGOE, 12), kb_font=F(SEGOE, 11))
    send_btn(d, label="Send", font=F(SEGOEB, 13))
    toast(d, 292, 686, "Saved — the draft attachment was replaced with the edited file", True, F(SEGOE, 12))
    watermark(d, "Save · the draft attachment is swapped")
    frames.append(img)
    return frames

def en_settings_frames():
    frames = []
    img = en_chrome(); d = ImageDraw.Draw(img)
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
    rounded(d, (sx + 284, sy + 106, sx + 364, sy + 138), 8, fill=PANEL2, outline=BORDER)
    text(d, (sx + 324, sy + 122), "md", F(CONSOL, 14), TXT_DIM, anchor="mm")
    text(d, (sx + 24, sy + 180), "Shift + Paste = always insert the raw text", F(SEGOE, 12), HINT_GREEN)
    text(d, (sx + 24, sy + 208), "Changes take effect immediately, no reload needed", F(SEGOE, 11), TXT_DIM)
    watermark(d, "Threshold / format on the plugin page")
    composer_box(d)
    text(d, (292, 754), "Send a message to DeepSeek…", F(SEGOE, 14), TXT_DIM)
    send_btn(d, label="Send", font=F(SEGOEB, 13))
    frames.append(img)

    img2 = img.copy(); d = ImageDraw.Draw(img2)
    d.rectangle((sx + 202, sy + 48, sx + 378, sy + 78), fill=EDIT_BG)
    text(d, (sx + 214, sy + 63), "5000", F(CONSOL, 16), ACCENT, anchor="lm")
    text(d, (sx + 392, sy + 63), "changed to 5000", F(SEGOE, 11), ACCENT2, anchor="lm")
    d.rectangle((sx + 200, sy + 106, sx + 280, sy + 138), fill=PANEL, outline=BORDER)
    text(d, (sx + 240, sy + 122), "txt", F(CONSOL, 14), TXT_DIM, anchor="mm")
    rounded(d, (sx + 284, sy + 106, sx + 364, sy + 138), 8, fill=ACCENT)
    text(d, (sx + 324, sy + 122), "md", F(CONSOL, 14), (255, 255, 255), anchor="mm")
    watermark(d, "Threshold 5000 · format md")
    frames.append(img2)
    return frames

def en_escape_frames():
    frames = []
    img = en_chrome(); d = ImageDraw.Draw(img)
    rounded(d, (288, 380, W - 52, 660), 12, fill=PANEL, outline=BORDER)
    text(d, (304, 400), "Hold Shift, then Ctrl+V — the raw text lands in the input box:", F(SEGOE, 13), TXT)
    y = 432
    for i in range(7):
        text(d, (304, y), ("line %03d: " % (i + 1)) + ELONG[:44], F(CONSOL, 13), TXT if i % 2 else TXT_DIM)
        y += 26
    watermark(d, "Shift + Paste · keep the raw text")
    composer_box(d)
    rounded(d, (288, 744, 940, 790), 10, fill=CARD_BG, outline=CARD_BR)
    text(d, (304, 767), "⇧ Shift held — this paste is not converted", F(SEGOE, 13), TIP_TX, anchor="lm")
    send_btn(d, label="Send", font=F(SEGOEB, 13))
    frames.append(img)

    img2 = en_chrome(); d = ImageDraw.Draw(img2)
    d.rectangle((288, 340, W - 52, 716), fill=PANEL, outline=BORDER)
    y = 356
    for i in range(13):
        text(d, (304, y), ("line %03d: " % (i + 1)) + ELONG[:44], F(CONSOL, 13), TXT if i % 2 else TXT_DIM)
        y += 26
    text(d, (304, y + 4), "▌ The raw text stays in the input box — edit it and send as usual", F(SEGOE, 13), HINT_GREEN)
    watermark(d, "After paste · no attachment created")
    composer_box(d)
    send_btn(d, label="Send", font=F(SEGOEB, 13))
    frames.append(img2)
    return frames

# ---------- feature overview panels ----------
def features_image(zh=True):
    PW, PH = 1560, 520
    img = Image.new("RGB", (PW, PH), (255, 255, 255))
    d = ImageDraw.Draw(img)
    titles = (["超长粘贴自动转附件", "点击卡片预览并编辑", "阈值与格式随时调整"] if zh else
              ["Long pastes become attachments", "Click a card to preview & edit", "Adjustable threshold & format"])
    subs = (["默认 20000 字，与网页版 DeepSeek 一致\n文件名取自文本开头几个词 + 时间戳",
             "Esc / 点遮罩关闭；编辑后保存\n草稿附件会被替换后重新上传",
             "1 – 100000000 字，即时生效\nShift + 粘贴始终保留纯文本原文"] if zh else
            ["Default 20,000 chars, DeepSeek Web style\nFile named after the first words + timestamp",
             "Esc / backdrop to close; saving a draft\nre-uploads and replaces the attachment",
             "1 – 100,000,000 chars, applies instantly\nShift + Paste always keeps the raw text"])
    panel_w = 480
    for i in range(3):
        x = 30 + i * (panel_w + 30)
        rounded(d, (x, 20, x + panel_w, PH - 20), 16, fill=(250, 251, 253), outline=BORDER, width=1)
        rounded(d, (x + 20, 44, x + 56, 80), 10, fill=ACCENT)
        text(d, (x + 38, 62), str(i + 1), F(SEGOEB, 16), (255, 255, 255), anchor="mm")
        text(d, (x + 70, 62), titles[i], (F(FONT_MSB, 17) if zh else F(SEGOEB, 16)), TXT, anchor="lm")
        y0 = 104
        if i == 0:
            rounded(d, (x + 20, y0, x + panel_w - 20, y0 + 200), 10, fill=PANEL, outline=BORDER)
            yy = y0 + 14
            for j in range(5):
                text(d, (x + 36, yy), (("第%03d行：" % (j + 1)) + LONGTEXT[:18]) if zh else (("line %03d: " % (j + 1)) + ELONG[:24]),
                     F(FONT_MS, 12) if zh else F(CONSOL, 11), TXT if j % 2 else TXT_DIM)
                yy += 22
            file_card(d, x + 32, y0 + 130, ("会议纪要-20261225.txt" if zh else "meeting-notes-20261225.txt"),
                      ("TXT · 21 KB"), w=380, name_font=F(FONT_MS, 12) if zh else F(SEGOE, 11), kb_font=F(FONT_MS, 10) if zh else F(SEGOE, 10))
        elif i == 1:
            rounded(d, (x + 20, y0, x + panel_w - 20, y0 + 200), 10, fill=PANEL, outline=BORDER)
            text(d, (x + 36, y0 + 14), ("会议纪要-20261225-164300.txt" if zh else "meeting-notes-20261225.txt"),
                 F(FONT_MSB, 13) if zh else F(SEGOEB, 12), TXT)
            d.line((x0_ := x + 36, y0 + 32, x + 200, y0 + 32), fill=ACCENT, width=2)
            yy = y0 + 46
            for j in range(3):
                text(d, (x + 36, yy), (("第%03d行：" % (j + 1)) + LONGTEXT[:18]) if zh else (("line %03d: " % (j + 1)) + ELONG[:24]),
                     F(FONT_MS, 12) if zh else F(CONSOL, 11), TXT if j % 2 else TXT_DIM)
                yy += 22
            rounded(d, (x + panel_w - 130, y0 + 150, x + panel_w - 40, y0 + 182), 8, fill=ACCENT)
            text(d, (x + panel_w - 85, y0 + 166), "编辑" if zh else "Edit",
                 F(FONT_MS, 13) if zh else F(SEGOEB, 12), (255, 255, 255), anchor="mm")
        else:
            rounded(d, (x + 20, y0, x + panel_w - 20, y0 + 200), 10, fill=PANEL, outline=BORDER)
            text(d, (x + 36, y0 + 18), ("转换阈值（字符数）" if zh else "Threshold (characters)"),
                 F(FONT_MS, 13) if zh else F(SEGOE, 12), TXT)
            rounded(d, (x + 200, y0 + 8, x + 360, y0 + 40), 8, fill=EDIT_BG, outline=ACCENT, width=2)
            text(d, (x + 214, y0 + 24), "20000", F(CONSOL, 14), TXT, anchor="lm")
            text(d, (x + 36, y0 + 66), ("附件格式" if zh else "Attachment format"),
                 F(FONT_MS, 13) if zh else F(SEGOE, 12), TXT)
            rounded(d, (x + 200, y0 + 56, x + 270, y0 + 86), 8, fill=ACCENT)
            text(d, (x + 235, y0 + 71), "txt", F(CONSOL, 13), (255, 255, 255), anchor="mm")
            rounded(d, (x + 276, y0 + 56, x + 346, y0 + 86), 8, fill=PANEL2, outline=BORDER)
            text(d, (x + 311, y0 + 71), "md", F(CONSOL, 13), TXT_DIM, anchor="mm")
            text(d, (x + 36, y0 + 116), ("⇧ Shift + 粘贴 = 保留纯文本原文" if zh else "⇧ Shift + Paste = keep the raw text"),
                 F(FONT_MS, 13) if zh else F(SEGOE, 12), HINT_GREEN)
        for k, line in enumerate(subs[i].split("\n")):
            text(d, (x + 24, PH - 92 + k * 26), line, F(FONT_MS, 13) if zh else F(SEGOE, 12), TXT_DIM)
        if i < 2:
            text(d, (x + panel_w + 15, PH // 2), "→", F(SEGOE, 26), ACCENT, anchor="mm")
    return img

def save_gif(frames, path, fps_ms=1100, scale=0.5):
    w, h = int(W * scale), int(H * scale)
    small = [f.resize((w, h), Image.LANCZOS) for f in frames]
    small[0].save(path, save_all=True, append_images=small[1:], duration=fps_ms, loop=0, optimize=True)
    print("GIF", path, len(small), "frames", os.path.getsize(path) // 1024, "KB")

def save_png(img, path):
    img.save(path, optimize=True)
    print("PNG", path, os.path.getsize(path) // 1024, "KB")

if __name__ == "__main__":
    save_gif(zh_frames(), os.path.join(OUT, "demo-zh.gif"))
    save_png(zh_frames()[1], os.path.join(OUT, "card-zh.png"))
    save_gif(zh_settings_frames(), os.path.join(OUT, "threshold-zh.gif"), fps_ms=1500)
    save_gif(zh_escape_frames(), os.path.join(OUT, "escape-zh.gif"), fps_ms=1600)
    save_png(features_image(zh=True), os.path.join(OUT, "features-zh.png"))
    save_gif(en_frames(), os.path.join(OUT, "demo-en.gif"))
    save_png(en_frames()[1], os.path.join(OUT, "card-en.png"))
    save_gif(en_settings_frames(), os.path.join(OUT, "threshold-en.gif"), fps_ms=1500)
    save_gif(en_escape_frames(), os.path.join(OUT, "escape-en.gif"), fps_ms=1600)
    save_png(features_image(zh=False), os.path.join(OUT, "features-en.png"))
