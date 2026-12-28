// The first build is featured. Each id has matching HTML, MP4 and WebP files in public/arcade.
export const games = [
  {
    id: 'ash-basin', title: '赤沙盆地', duration: '0:35',
    description: '驾驶砾石号穿过废土，沿途迎战机械兽。也可以绕进岔路，寻找通往 07 号熔炉的捷径。',
  },
  {
    id: 'depth', title: '纵深试驾', duration: '0:12',
    description: '沿公路前后换线，比较步行和驾驶时的视野。',
  },
  {
    id: 'compact', title: '轻型战车', duration: '0:15',
    description: '调整车身大小，找准冲撞和闪避的时机。',
  },
  {
    id: 'duo', title: '人车协同', duration: '0:16',
    description: '下车标记弱点，再登车用主炮引爆。',
  },
  {
    id: 'hd2d', title: '熔炼厂交锋', duration: '0:14',
    description: '在旧熔炼厂架炮，迎击重型破拆机。',
  },
  {
    id: 'drive', title: '战车初试', duration: '0:08',
    description: '驾驶初代战车，衔接扫射、冲撞和炮击。',
  },
];

export type Game = (typeof games)[number];
