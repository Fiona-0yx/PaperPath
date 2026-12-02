// Stable IDs preserve shelf routes and previously selected interests.
export const groveCategories = [
  { id: 'machine-learning', title: { zh: '半监督学习', en: 'Semi-Supervised Learning' },
    aliases: ['半监督', '机器学习基础', '机器学习', 'machine learning', 'machine learning foundations'] },
  { id: 'neural-networks', title: { zh: '图神经网络', en: 'Graph Neural Networks' },
    aliases: ['图网络', '神经网络', 'gnn', 'graph neural network', 'neural networks'] },
  { id: 'deep-learning', title: { zh: '知识蒸馏', en: 'Knowledge Distillation' },
    aliases: ['模型蒸馏', '模型压缩', '知识蒸馏与模型压缩', '深度学习', 'model compression', 'deep learning'] },
  { id: 'computer-vision', title: { zh: '计算机视觉', en: 'Computer Vision' } },
  { id: 'natural-language', title: { zh: '自然语言处理', en: 'Natural Language Processing' } },
];

export const categoryTerms = category => [...Object.values(category.title), ...(category.aliases || [])]
  .map(label => label.toLowerCase());
