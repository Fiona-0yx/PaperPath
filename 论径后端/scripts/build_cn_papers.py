"""下载 15 篇中文综述并生成 arxiv-papers.js 与 paper-catalog.mjs。"""
import io, json, re, sys, time, urllib.request
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from extract_cn_pdf import extract as extract_pdf

SHARED = Path(r'C:/Users/lenovo/Desktop/PaperPath-fzy/复杂前端/lun-path/shared')
CATALOG = Path(r'C:/Users/lenovo/Desktop/PaperPath-fzy/论径后端/recommendation/paper-catalog.mjs')

# (id, category, title, year, pdf, level, handsOn, keywords, guide_zh, guide_en)
PAPERS = [
  ('neural-network-history', 'neural-networks', '神经网络七十年：回顾与展望', 2016,
   'http://cjc.ict.ac.cn/online/onlinepaper/jlc-201672183246.pdf', 'starter', False,
   ['神经网络', '深度学习', '神经网络发展历程'],
   '从 M-P 神经元读到深度学习，理清神经网络七十年发展的主线与转折。',
   'Trace the seventy-year history of neural networks, from the M-P neuron to deep learning.'),
  ('gan-image-generation', 'neural-networks', '生成对抗网络及其在图像生成中的应用研究综述', 2021,
   'http://cjc.ict.ac.cn/online/onlinepaper/cfj-2021128204713.pdf', 'starter', False,
   ['生成对抗网络', 'GAN', '图像生成'],
   '理解生成器与判别器的博弈，再看模式崩溃等训练难题如何被缓解。',
   'Grasp the generator-discriminator game and how training problems like mode collapse are eased.'),
  ('gcn-survey', 'neural-networks', '图卷积神经网络综述', 2020,
   'http://cjc.ict.ac.cn/online/onlinepaper/xbb-2020514175943.pdf', 'advanced', False,
   ['图卷积', '图神经网络', 'GCN'],
   '弄清图卷积如何在图结构上做邻居聚合，把卷积从图像推广到图。',
   'See how graph convolution aggregates neighbours to extend convolution to graph data.'),
  ('semi-supervised-learning', 'machine-learning', '半监督学习方法', 2015,
   'http://cjc.ict.ac.cn/online/onlinepaper/ljw02170-2015721213705.pdf', 'starter', False,
   ['半监督学习', '机器学习', '无监督学习'],
   '理解如何在少量标注加大量未标注数据上学习，比较各类半监督方法。',
   'Understand learning from few labelled and many unlabelled examples, and compare approaches.'),
  ('distributed-constraint-optimization', 'machine-learning', '分布式约束优化问题研究及其进展', 2015,
   'http://cjc.ict.ac.cn/online/onlinepaper/lxl-2015721213945.pdf', 'advanced', False,
   ['优化', '约束优化', '分布式'],
   '看分布式环境下如何协调多个智能体求解带约束的优化问题。',
   'See how multiple agents coordinate to solve constrained optimization problems in a distributed setting.'),
  ('offline-rl-evaluation', 'machine-learning', '强化学习离线策略评估研究综述', 2022,
   'http://cjc.ict.ac.cn/online/onlinepaper/wsr-202297212656.pdf', 'advanced', False,
   ['强化学习', '离线策略评估', '机器学习'],
   '理解离线强化学习里如何在无法试错时评估策略好坏。',
   'Understand how to evaluate policies in offline reinforcement learning without trial and error.'),
  ('cnn-survey', 'deep-learning', '卷积神经网络研究综述', 2017,
   'http://cjc.ict.ac.cn/online/onlinepaper/zfy-2017611182348.pdf', 'starter', False,
   ['卷积神经网络', 'CNN', '深度学习'],
   '从卷积、池化到全连接，逐层看清 CNN 的结构与训练方法。',
   'Walk through convolution, pooling and fully-connected layers to see the structure and training of CNNs.'),
  ('autoencoder-survey', 'deep-learning', '自编码神经网络理论及应用综述', 2019,
   'http://cjc.ict.ac.cn/online/onlinepaper/yfn-201916192006.pdf', 'starter', False,
   ['自编码器', '表示学习', '深度学习'],
   '理解自编码器如何用重建任务学到紧凑表示，并延伸到去噪与变分版本。',
   'See how autoencoders learn compact representations via reconstruction, and their denoising and variational variants.'),
  ('knowledge-distillation', 'deep-learning', '深度学习中知识蒸馏研究综述', 2022,
   'http://cjc.ict.ac.cn/online/onlinepaper/srr-202286133414.pdf', 'advanced', False,
   ['知识蒸馏', '模型压缩', '深度学习'],
   '看如何让一个大模型把知识"教"给更小的模型，实现压缩与加速。',
   'See how a large model transfers its knowledge to a smaller one for compression and speed.'),
  ('deep-cnn-cv', 'computer-vision', '深度卷积神经网络的发展及其在计算机视觉领域的应用', 2019,
   'http://cjc.ict.ac.cn/online/onlinepaper/zs-2019319124816.pdf', 'starter', False,
   ['计算机视觉', '卷积神经网络', '图像识别'],
   '沿着 AlexNet 之后的脉络，看深度 CNN 如何在视觉任务中不断突破。',
   'Follow the post-AlexNet lineage of deep CNNs and how they advanced visual tasks.'),
  ('monocular-depth-estimation', 'computer-vision', '基于深度学习的单目深度估计方法综述', 2022,
   'http://cjc.ict.ac.cn/online/onlinepaper/jjj-202261491607.pdf', 'advanced', False,
   ['深度估计', '单目视觉', '计算机视觉'],
   '理解如何从一张普通照片估计每个像素的距离（深度图）。',
   'Understand how to estimate per-pixel distance (depth) from a single ordinary image.'),
  ('video-object-segmentation', 'computer-vision', '深度学习在视频对象分割中的应用与展望', 2021,
   'http://cjc.ict.ac.cn/online/onlinepaper/cj-202128100702.pdf', 'advanced', False,
   ['视频对象分割', '图像分割', '计算机视觉'],
   '看深度学习如何在一段视频里持续追踪并分割出目标对象。',
   'See how deep learning keeps tracking and segmenting a target object across a video.'),
  ('word-embedding-survey', 'natural-language', '分布式单词表示综述', 2019,
   'http://cjc.ict.ac.cn/online/onlinepaper/42-7-10-201974193022.pdf', 'starter', False,
   ['词向量', '词嵌入', 'word2vec', '自然语言处理'],
   '理解词为什么能被表示成向量，以及 word2vec 等模型如何学到语义。',
   'Understand why words become vectors and how models like word2vec learn meaning.'),
  ('neural-machine-translation', 'natural-language', '神经机器翻译综述', 2018,
   'http://cjc.ict.ac.cn/online/onlinepaper/lyc-20181213151149.pdf', 'starter', False,
   ['机器翻译', 'Transformer', '序列到序列', '自然语言处理'],
   '从序列到序列模型到注意力机制，理清神经机器翻译的核心脉络。',
   'Trace neural machine translation from sequence-to-sequence models to attention.'),
  ('topic-model-survey', 'natural-language', '概率主题模型综述', 2021,
   'http://cjc.ict.ac.cn/online/onlinepaper/hyn-20216780619.pdf', 'advanced', False,
   ['主题模型', 'LDA', '文本挖掘', '自然语言处理'],
   '理解如何从一堆文档中自动发现隐藏的主题分布。',
   'Understand how latent topic distributions are discovered from a corpus of documents.'),
]

def download(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    return urllib.request.urlopen(req, timeout=90).read()

def build():
    arxiv = []
    catalog = []
    for (pid, cat, title, year, pdf, level, handsOn, kws, gz, ge) in PAPERS:
        try:
            result = extract_pdf(pdf, title)
        except Exception as e:
            print('FAIL', pid, type(e).__name__, str(e)[:90])
            continue
        sections = [{'id': f'sec-{i}', 'heading': s['heading'], 'paragraphs': s['paragraphs']}
                    for i, s in enumerate(result['sections'], 1)]
        arxiv.append({
            'id': pid, 'categoryId': cat, 'title': title, 'language': '中文',
            'version': 'v1', 'difficulty': 1 if level == 'starter' else 2,
            'materialKind': 'open-text', 'original': pdf,
            'abstract': result['abstract'], 'sections': sections,
        })
        catalog.append({
            'id': pid, 'keywords': kws, 'category': cat, 'title': title,
            'year': year, 'url': pdf, 'level': level, 'handsOn': handsOn,
            'guide': [gz, ge],
        })
        print(f'OK  {pid}: 摘要{len(result["abstract"])}字 · {len(sections)}节 · {sum(len(s["paragraphs"]) for s in sections)}段')

    # 写 arxiv-papers.js
    js = '// 站内全文（正文）。中文综述摘自《计算机学报》官网，公式与图未纳入，请点「查看完整原文」看原版。\n'
    js += 'export const arxivPapers = ' + json.dumps(arxiv, ensure_ascii=False, indent=2) + ';\n'
    (SHARED / 'arxiv-papers.js').write_text(js, encoding='utf-8')

    # 写 paper-catalog.mjs
    cat_js = 'export const paperCatalog = ' + json.dumps(catalog, ensure_ascii=False, indent=2) + ';\n'
    CATALOG.write_text(cat_js, encoding='utf-8')

    print(f'\n完成：{len(arxiv)} 篇正文 -> arxiv-papers.js，{len(catalog)} 条目录 -> paper-catalog.mjs')

if __name__ == '__main__':
    build()
