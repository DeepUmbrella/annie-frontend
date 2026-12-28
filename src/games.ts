export type Game = {
  id: string;
  title: string;
  description: string;
  duration?: string;
  entry: string;
  cover: string;
  video: string;
};

export type GameSeries = {
  id: string;
  title: string;
  titleEn?: string;
  featured: Game;
  more: Game[];
};

const origin = new URL(import.meta.env.VITE_ARCADE_ORIGIN || 'https://games.linany.com').origin;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function required(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error('游戏清单字段缺失');
  return value.trim();
}

function identifier(value: unknown, used: Set<string>) {
  const id = required(value);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || used.has(id)) throw new Error('游戏 ID 无效或重复');
  used.add(id);
  return id;
}

// The manifest can select files within one game, never a different iframe host.
function asset(value: unknown, series: string, extensions: RegExp) {
  const path = required(value);
  if (!path.startsWith('/games/' + series + '/') || !extensions.test(path) ||
      !path.slice(1).split('/').every(part => /^[a-zA-Z0-9_-][a-zA-Z0-9._-]*$/.test(part))) {
    throw new Error('游戏资源地址无效');
  }
  return origin + path;
}

export async function fetchGames(signal: AbortSignal): Promise<GameSeries[]> {
  const response = await fetch(origin + '/catalog.json', {
    signal, cache: 'no-store', credentials: 'omit', redirect: 'error',
  });
  if (!response.ok) throw new Error('无法获取游戏清单');
  const data: unknown = await response.json();
  if (!isObject(data) || data.version !== 1 || !Array.isArray(data.games)) throw new Error('游戏清单格式无效');

  const seriesIds = new Set<string>();
  const demoIds = new Set<string>();
  return data.games.map((series: unknown) => {
    if (!isObject(series) || !Array.isArray(series.demos)) throw new Error('游戏版本列表无效');
    const id = identifier(series.id, seriesIds);
    const demos: Game[] = series.demos.map((demo: unknown) => {
      if (!isObject(demo)) throw new Error('试玩版本无效');
      return {
        id: identifier(demo.id, demoIds),
        title: required(demo.title),
        description: required(demo.description),
        duration: demo.duration == null ? undefined : required(demo.duration),
        entry: asset(demo.entry, id, /\.html$/i),
        cover: asset(demo.cover, id, /\.(webp|jpe?g|png)$/i),
        video: asset(demo.video, id, /\.mp4$/i),
      };
    });
    const featured = demos.find(d => d.id === series.defaultDemo);
    if (!featured) throw new Error('找不到推荐版本');
    return {
      id, title: required(series.title),
      titleEn: series.titleEn == null ? undefined : required(series.titleEn),
      featured, more: demos.filter(d => d !== featured),
    };
  });
}
