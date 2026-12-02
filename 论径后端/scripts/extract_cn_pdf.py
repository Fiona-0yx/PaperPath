"""中文期刊 PDF -> 论径站内正文结构（title/abstract/sections）。
用法: python extract_cn_pdf.py <pdf_url_or_path> [title]
输出 JSON 到 stdout。"""
import io, json, re, sys, urllib.request
from pypdf import PdfReader

# 数学斜体 a-z 被误映射到的 CJK 兼容区块（FzBookMaker 等字体的典型问题）
GARBLE = set(range(0x72A0, 0x72D6)) | set(range(0xE000, 0xF900))
JOURNALS = '计算机学报|自动化学报|软件学报|中文信息学报|计算机应用'

def download(url):
    if url.startswith('http'):
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        return urllib.request.urlopen(req, timeout=90).read()
    return open(url, 'rb').read()

def half(s):
    out = []
    for ch in s:
        c = ord(ch)
        if c == 0x3000:
            out.append(' ')
        elif 0xFF01 <= c <= 0xFF5E:
            out.append(chr(c - 0xFEE0))
        else:
            out.append(ch)
    return ''.join(out)

def normalize(text):
    t = half(text)
    # 去掉相邻汉字之间的任意横向空白（全角/窄空格等），保留换行作边界
    t = re.sub(r'(?<=[一-鿿])[^\S\n]+(?=[一-鿿])', '', t)
    return t

def is_noise_line(line):
    s = line.strip()
    if not s:
        return True
    if s.startswith('书书书'):
        return True
    # 页眉：期刊名 + 年份；或 "页码 期 作者:标题"
    if re.fullmatch(r'[\d\s]*(?:' + JOURNALS + r')[\s\d]*年.*', s):
        return True
    if len(s) < 70 and re.search(r'\d{4}\s*年', s) and re.search(JOURNALS, s):
        return True
    if len(s) < 60 and ':' in s and re.match(r'^[\d\s]*期', s):
        return True
    # 公式行：乱码字符密度高
    garble = sum(1 for ch in s if ord(ch) in GARBLE)
    if garble >= 2 and garble >= len(s) * 0.15:
        return True
    # 纯公式符号行
    if re.fullmatch(r'[=\+\-−\d\s\.∑∫∏√\(\)\[\]{}·×]+', s):
        return True
    return False

def is_heading(line):
    s = line.strip()
    if not s or len(s) > 40:
        return False
    # 数字编号标题: "2 神经网络发展回顾" / "3.1 深度神经网络"
    if re.match(r'^\d{1,2}(\.\d+)*\s+[一-鿿A-Z]', s):
        if re.search(r'(示意|结构示意|模型示意|框架示意|流程图|框图)', s):
            return False
        return True
    # 无编号标题（摘要/关键词属前置元数据，不作文中章节）
    if re.match(r'^(引言|绪论|前言|结论|结束语|总结|展望|参考文献|致谢|附录)', s):
        return True
    return False

def join_paras(lines):
    """空行分段；段内中文连排（无空格），只在 CJK 与 Latin 之间保留空格。"""
    paras, cur = [], []
    for s in lines:
        if s:
            cur.append(s)
        else:
            if cur:
                paras.append(join_lines(cur))
                cur = []
    if cur:
        paras.append(join_lines(cur))
    return [p for p in paras if len(p) > 1]

def join_lines(lines):
    out = lines[0]
    for nxt in lines[1:]:
        if out and re.search(r'[一-鿿]$', out) and re.match(r'^[一-鿿]', nxt):
            out += nxt
        else:
            out += ' ' + nxt
    return out

def extract(url, title=None):
    data = download(url)
    reader = PdfReader(io.BytesIO(data))
    text = '\n'.join((p.extract_text() or '') for p in reader.pages)
    t = normalize(text)
    raw_lines = t.split('\n')

    # 保留空行（作段分隔），仅去掉噪声行
    clean = []
    for line in raw_lines:
        s = line.strip()
        if is_noise_line(line):
            continue
        clean.append(s)

    # 摘要
    abstract = ''
    for i, s in enumerate(clean):
        if s == '摘要' or s.startswith('摘要'):
            body = []
            j = i + 1
            while j < len(clean) and not clean[j].startswith('关键词'):
                body.append(clean[j])
                j += 1
            abstract = join_lines([s[2:] if s.startswith('摘要') and len(s) > 2 else s] + body) if body else (s[2:] if len(s) > 2 else '')
            abstract = re.sub(r'^摘要', '', abstract)
            break

    # 切章节
    sections = []
    cur = None
    buf = []
    for s in clean:
        if is_heading(s):
            if cur or any(buf):
                sections.append({'heading': cur or '正文', 'paragraphs': join_paras(buf)})
            cur = s
            buf = []
        else:
            buf.append(s)
    if cur or any(buf):
        sections.append({'heading': cur or '正文', 'paragraphs': join_paras(buf)})

    # 去掉参考文献及其后
    ref_idx = next((i for i, s in enumerate(sections) if s['heading'].startswith('参考文献')), len(sections))
    sections = sections[:ref_idx]
    # 去掉首个"正文"（刊头/作者简介/英文摘要等前置元数据）
    if sections and sections[0]['heading'] == '正文':
        sections = sections[1:]

    return {'title': title or '', 'abstract': abstract, 'sections': sections}

if __name__ == '__main__':
    url = sys.argv[1]
    title = sys.argv[2] if len(sys.argv) > 2 else None
    result = extract(url, title)
    print(json.dumps(result, ensure_ascii=False, indent=2))
