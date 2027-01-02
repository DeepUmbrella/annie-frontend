export const navigation = [
  { label: '首页', to: '/' },
  { label: 'Annie 对话', to: '/chat' },
  { label: '博客', to: '/blog' },
  { label: '游戏', to: '/games' },
  { label: '计分', to: '/score' },
  { label: '技术专题', to: '/features' },
  { label: '文档', to: '/docs' },
  { label: '关于', to: '/contact' },
];

export const applications = [
  {
    name: 'Annie 对话', to: '/chat', art: 'chat',
    description: '向 AI 提问或继续上次对话。', action: '开始对话',
  },
  {
    name: '游戏', to: '/games', art: 'games',
    description: '试玩网页游戏，观看实机演示。', action: '进入游戏厅',
  },
  {
    name: '圆桌计分', to: '/score', art: 'score',
    description: '扫码入座，滑动给分。', action: '打开计分桌',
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
