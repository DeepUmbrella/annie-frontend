const mahjongUrl = 'https://rooms.linany.com/';

export const navigation = [
  { label: '首页', to: '/' },
  { label: '海克斯麻将', to: mahjongUrl },
  { label: 'Annie 对话', to: '/chat' },
  { label: '博客', to: '/blog' },
  { label: '技术专题', to: '/features' },
  { label: '文档', to: '/docs' },
  { label: '关于', to: '/contact' },
];

export const applications = [
  {
    name: '海克斯麻将', to: mahjongUrl, art: 'mahjong',
    description: '四人线下川麻，请横屏使用。', action: '进入大厅',
  },
  {
    name: 'Annie 对话', to: '/chat', art: 'chat',
    description: '向 AI 提问或继续上次对话。', action: '开始对话',
  },
  {
    name: '技术专题', to: '/features', art: 'topics',
    description: '探索智能体、检索与自动化。', action: '浏览专题',
  },
  {
    name: '开发者文档', to: '/docs', art: 'docs',
    description: '查阅接入指南和 API 参考。', action: '查看文档',
  },
];
