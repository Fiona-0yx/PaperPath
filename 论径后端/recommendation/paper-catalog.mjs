export const paperCatalog = [
  {
    "id": "semi-supervised-learning",
    "keywords": [
      "半监督学习",
      "标注样本",
      "未标注数据",
      "semi-supervised learning",
      "unlabeled data"
    ],
    "category": "machine-learning",
    "title": "半监督学习方法",
    "year": 2015,
    "url": "http://cjc.ict.ac.cn/online/onlinepaper/ljw02170-2015721213705.pdf",
    "level": "starter",
    "handsOn": false,
    "guide": [
      "理解如何在少量标注加大量未标注数据上学习，比较各类半监督方法。",
      "Understand learning from few labelled and many unlabelled examples, and compare approaches."
    ]
  },
  {
    "id": "drift-semi-supervised",
    "keywords": [
      "概念漂移",
      "数据流分类",
      "半监督",
      "协同训练",
      "concept drift",
      "stream classification"
    ],
    "category": "machine-learning",
    "title": "概念漂移数据流半监督分类综述",
    "year": 2022,
    "url": "https://www.jos.org.cn/html/2022/4/6476.htm",
    "level": "advanced",
    "handsOn": false,
    "guide": [
      "画出数据到达、发现漂移、取得标签和更新模型的时间线。",
      "Sketch when data arrive, drift is detected, labels are obtained, and classifiers are updated."
    ]
  },
  {
    "id": "curriculum-semi-supervised-detection",
    "keywords": [
      "课程学习",
      "伪标签",
      "确认偏差",
      "半监督目标检测",
      "curriculum learning",
      "pseudo-label"
    ],
    "category": "machine-learning",
    "title": "课程学习指导下的半监督目标检测框架",
    "year": 2024,
    "url": "https://www.joca.cn/CN/10.11772/j.issn.1001-9081.2023081062",
    "level": "advanced",
    "handsOn": false,
    "guide": [
      "对照实验表，区分伪标签评分与调度策略分别解决的问题。",
      "Use the experiments to distinguish pseudo-label reliability from training scheduling."
    ]
  },
  {
    "id": "fixmatch",
    "keywords": [
      "FixMatch",
      "伪标签",
      "一致性正则",
      "置信度阈值",
      "pseudo-labeling",
      "consistency regularization"
    ],
    "category": "machine-learning",
    "title": "FixMatch: Simplifying Semi-Supervised Learning with Consistency and Confidence",
    "year": 2020,
    "url": "https://proceedings.neurips.cc/paper_files/paper/2020/hash/06964dce9addb1c5cb5d6e3d9838f733-Abstract.html",
    "level": "starter",
    "handsOn": true,
    "guide": [
      "给三张图设置预测置信度，手算它们是否进入未标注损失。",
      "Give three images confidence scores and work out which enter the unlabeled loss."
    ]
  },
  {
    "id": "mean-teacher",
    "keywords": [
      "Mean Teacher",
      "指数移动平均",
      "一致性目标",
      "半监督学习",
      "exponential moving average",
      "consistency targets"
    ],
    "category": "machine-learning",
    "title": "Mean teachers are better role models: Weight-averaged consistency targets improve semi-supervised deep learning results",
    "year": 2017,
    "url": "https://proceedings.neurips.cc/paper_files/paper/2017/hash/68053af2923e00204c3ca7c6a3150cf7-Abstract.html",
    "level": "advanced",
    "handsOn": true,
    "guide": [
      "用两次学生参数更新手算教师的指数移动平均。",
      "Calculate the teacher's exponential moving average after two student updates."
    ]
  },
  {
    "id": "gcn-survey",
    "keywords": [
      "图卷积",
      "图神经网络",
      "谱方法",
      "空间方法",
      "graph convolution",
      "graph neural network"
    ],
    "category": "neural-networks",
    "title": "图卷积神经网络综述",
    "year": 2020,
    "url": "http://cjc.ict.ac.cn/online/onlinepaper/xbb-2020514175943.pdf",
    "level": "advanced",
    "handsOn": false,
    "guide": [
      "弄清图卷积如何在图结构上做邻居聚合，把卷积从图像推广到图。",
      "See how graph convolution aggregates neighbours to extend convolution to graph data."
    ]
  },
  {
    "id": "complex-graph-gnn",
    "keywords": [
      "异质图",
      "动态图",
      "超图",
      "复杂图",
      "heterogeneous graph",
      "temporal graph",
      "hypergraph"
    ],
    "category": "neural-networks",
    "title": "图神经网络在复杂图挖掘上的研究进展",
    "year": 2022,
    "url": "https://www.jos.org.cn/html/2022/10/6626.htm",
    "level": "advanced",
    "handsOn": false,
    "guide": [
      "用作者、论文、会议画一张小图，对照三种复杂关系。",
      "Use a tiny author-paper-venue graph to distinguish three kinds of complex relations."
    ]
  },
  {
    "id": "graph-classification-survey",
    "keywords": [
      "图分类",
      "图级表示",
      "图池化",
      "图核",
      "graph classification",
      "graph pooling"
    ],
    "category": "neural-networks",
    "title": "图分类研究综述",
    "year": 2022,
    "url": "https://www.jos.org.cn/html/2022/1/6323.htm",
    "level": "advanced",
    "handsOn": false,
    "guide": [
      "区分节点分类与图分类，再对三节点图手算一种读出。",
      "Distinguish node classification from graph classification and compute a simple readout."
    ]
  },
  {
    "id": "kipf-gcn",
    "keywords": [
      "Kipf GCN",
      "GCN",
      "图卷积",
      "归一化邻接矩阵",
      "graph convolution",
      "node classification"
    ],
    "category": "neural-networks",
    "title": "Semi-Supervised Classification with Graph Convolutional Networks",
    "year": 2017,
    "url": "https://arxiv.org/abs/1609.02907",
    "level": "starter",
    "handsOn": true,
    "guide": [
      "在两节点图上加自环，手算一层邻居聚合。",
      "Add self-loops to a two-node graph and compute one layer of aggregation by hand."
    ]
  },
  {
    "id": "graph-attention-networks",
    "keywords": [
      "GAT",
      "图注意力",
      "注意力权重",
      "多头聚合",
      "graph attention",
      "masked attention"
    ],
    "category": "neural-networks",
    "title": "Graph Attention Networks",
    "year": 2018,
    "url": "https://arxiv.org/abs/1710.10903",
    "level": "advanced",
    "handsOn": true,
    "guide": [
      "画两条邻接边，比一比均匀聚合和有权聚合的结果。",
      "Draw two neighbors and compare uniform aggregation with learned weighted aggregation."
    ]
  },
  {
    "id": "knowledge-distillation",
    "keywords": [
      "知识蒸馏",
      "模型压缩",
      "教师模型",
      "学生模型",
      "knowledge distillation",
      "model compression"
    ],
    "category": "deep-learning",
    "title": "深度学习中知识蒸馏研究综述",
    "year": 2022,
    "url": "http://cjc.ict.ac.cn/online/onlinepaper/srr-202286133414.pdf",
    "level": "advanced",
    "handsOn": false,
    "guide": [
      "看如何让一个大模型把知识\"教\"给更小的模型，实现压缩与加速。",
      "See how a large model transfers its knowledge to a smaller one for compression and speed."
    ]
  },
  {
    "id": "deep-model-compression-survey",
    "keywords": [
      "模型压缩",
      "剪枝",
      "量化",
      "知识蒸馏",
      "model compression",
      "pruning",
      "quantization"
    ],
    "category": "deep-learning",
    "title": "深度学习模型压缩与加速综述",
    "year": 2021,
    "url": "https://www.jos.org.cn/html/2021/1/6096.htm",
    "level": "starter",
    "handsOn": false,
    "guide": [
      "用参数量、精度和时延三列比较蒸馏与量化。",
      "Compare distillation and quantization by parameters, accuracy, and latency."
    ]
  },
  {
    "id": "visual-distillation-survey",
    "keywords": [
      "视觉知识蒸馏",
      "视觉 Transformer",
      "输出蒸馏",
      "特征蒸馏",
      "vision distillation",
      "vision transformer"
    ],
    "category": "deep-learning",
    "title": "面向视觉算法的知识蒸馏研究综述",
    "year": 2026,
    "url": "https://crad.ict.ac.cn/cn/article/pdf/preview/10.7544/issn1000-1239.202440694.pdf",
    "level": "advanced",
    "handsOn": false,
    "guide": [
      "画表对照输出、特征和关系三种蒸馏信号。",
      "Make a table comparing output, feature, and relational distillation signals."
    ]
  },
  {
    "id": "hinton-distillation",
    "keywords": [
      "Hinton distillation",
      "软标签",
      "软目标",
      "温度缩放",
      "soft targets",
      "temperature scaling"
    ],
    "category": "deep-learning",
    "title": "Distilling the Knowledge in a Neural Network",
    "year": 2015,
    "url": "https://arxiv.org/abs/1503.02531",
    "level": "starter",
    "handsOn": true,
    "guide": [
      "比较同一样本的硬标签与软目标，说出后者多给了什么信息。",
      "Compare a hard label with a soft target and identify the extra information."
    ]
  },
  {
    "id": "fitnets",
    "keywords": [
      "FitNets",
      "特征蒸馏",
      "中间特征",
      "教师提示层",
      "feature distillation",
      "intermediate representations"
    ],
    "category": "deep-learning",
    "title": "FitNets: Hints for Thin Deep Nets",
    "year": 2015,
    "url": "https://arxiv.org/abs/1412.6550",
    "level": "advanced",
    "handsOn": true,
    "guide": [
      "画出教师提示层、学生指导层和适配器之间的训练路径。",
      "Trace the training path from the student's guided layer through the adapter to the teacher hint."
    ]
  },
  {
    "id": "deep-cnn-cv",
    "keywords": [
      "计算机视觉",
      "卷积神经网络",
      "图像识别"
    ],
    "category": "computer-vision",
    "title": "深度卷积神经网络的发展及其在计算机视觉领域的应用",
    "year": 2019,
    "url": "http://cjc.ict.ac.cn/online/onlinepaper/zs-2019319124816.pdf",
    "level": "starter",
    "handsOn": false,
    "guide": [
      "沿着 AlexNet 之后的脉络，看深度 CNN 如何在视觉任务中不断突破。",
      "Follow the post-AlexNet lineage of deep CNNs and how they advanced visual tasks."
    ]
  },
  {
    "id": "monocular-depth-estimation",
    "keywords": [
      "深度估计",
      "单目视觉",
      "计算机视觉"
    ],
    "category": "computer-vision",
    "title": "基于深度学习的单目深度估计方法综述",
    "year": 2022,
    "url": "http://cjc.ict.ac.cn/online/onlinepaper/jjj-202261491607.pdf",
    "level": "advanced",
    "handsOn": false,
    "guide": [
      "理解如何从一张普通照片估计每个像素的距离（深度图）。",
      "Understand how to estimate per-pixel distance (depth) from a single ordinary image."
    ]
  },
  {
    "id": "video-object-segmentation",
    "keywords": [
      "视频对象分割",
      "图像分割",
      "计算机视觉"
    ],
    "category": "computer-vision",
    "title": "深度学习在视频对象分割中的应用与展望",
    "year": 2021,
    "url": "http://cjc.ict.ac.cn/online/onlinepaper/cj-202128100702.pdf",
    "level": "advanced",
    "handsOn": false,
    "guide": [
      "看深度学习如何在一段视频里持续追踪并分割出目标对象。",
      "See how deep learning keeps tracking and segmenting a target object across a video."
    ]
  },
  {
    "id": "word-embedding-survey",
    "keywords": [
      "词向量",
      "词嵌入",
      "word2vec",
      "自然语言处理"
    ],
    "category": "natural-language",
    "title": "分布式单词表示综述",
    "year": 2019,
    "url": "http://cjc.ict.ac.cn/online/onlinepaper/42-7-10-201974193022.pdf",
    "level": "starter",
    "handsOn": false,
    "guide": [
      "理解词为什么能被表示成向量，以及 word2vec 等模型如何学到语义。",
      "Understand why words become vectors and how models like word2vec learn meaning."
    ]
  },
  {
    "id": "neural-machine-translation",
    "keywords": [
      "机器翻译",
      "Transformer",
      "序列到序列",
      "自然语言处理"
    ],
    "category": "natural-language",
    "title": "神经机器翻译综述",
    "year": 2018,
    "url": "http://cjc.ict.ac.cn/online/onlinepaper/lyc-20181213151149.pdf",
    "level": "starter",
    "handsOn": false,
    "guide": [
      "从序列到序列模型到注意力机制，理清神经机器翻译的核心脉络。",
      "Trace neural machine translation from sequence-to-sequence models to attention."
    ]
  },
  {
    "id": "topic-model-survey",
    "keywords": [
      "主题模型",
      "LDA",
      "文本挖掘",
      "自然语言处理"
    ],
    "category": "natural-language",
    "title": "概率主题模型综述",
    "year": 2021,
    "url": "http://cjc.ict.ac.cn/online/onlinepaper/hyn-20216780619.pdf",
    "level": "advanced",
    "handsOn": false,
    "guide": [
      "理解如何从一堆文档中自动发现隐藏的主题分布。",
      "Understand how latent topic distributions are discovered from a corpus of documents."
    ]
  },
  {
    "id": "yolo",
    "keywords": [
      "yolo",
      "object detection",
      "目标检测",
      "实时检测"
    ],
    "category": "computer-vision",
    "title": "You Only Look Once: Unified, Real-Time Object Detection",
    "year": 2016,
    "url": "https://arxiv.org/abs/1506.02640",
    "level": "advanced",
    "handsOn": true,
    "guide": [
      "理解「把检测当作一次回归」的核心思想，对比两阶段方法看速度优势从哪来。",
      "Understand detection-as-regression, and compare with two-stage methods to see where the speed comes from."
    ]
  },
  {
    "id": "mask-rcnn",
    "keywords": [
      "mask r-cnn",
      "实例分割",
      "instance segmentation",
      "分割"
    ],
    "category": "computer-vision",
    "title": "Mask R-CNN",
    "year": 2017,
    "url": "https://arxiv.org/abs/1703.06870",
    "level": "advanced",
    "handsOn": true,
    "guide": [
      "理解在 Faster R-CNN 上加一个 mask 分支，如何让网络同时做检测和实例分割。",
      "See how adding a mask branch to Faster R-CNN lets one network do detection and instance segmentation together."
    ]
  },
  {
    "id": "transformer",
    "keywords": [
      "transformer",
      "自注意力",
      "机器翻译",
      "self-attention",
      "machine translation"
    ],
    "category": "natural-language",
    "title": "Attention Is All You Need",
    "year": 2017,
    "url": "https://arxiv.org/abs/1706.03762",
    "level": "advanced",
    "handsOn": true,
    "guide": [
      "找到缩放点积注意力公式，用一个查询和两个键算出点积，按原文顺序完成缩放、softmax 和加权求和。",
      "Find the scaled dot-product attention formula and work through it with one query and two keys."
    ]
  },
  {
    "id": "bert",
    "keywords": [
      "bert",
      "双向编码器",
      "预训练",
      "pretraining",
      "transformer"
    ],
    "category": "natural-language",
    "title": "BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding",
    "year": 2018,
    "url": "https://arxiv.org/abs/1810.04805",
    "level": "advanced",
    "handsOn": true,
    "guide": [
      "理解 MLM（遮蔽语言模型）和下一句预测两个预训练任务，看双向上下文如何被学到。",
      "Understand the masked-language and next-sentence tasks, and how bidirectional context is learned."
    ]
  }
];
