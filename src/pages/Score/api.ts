import { buildApiUrl } from '../../service/api';

export type Player = { seat: number; name: string; score: number };
export type Swap = { id: string; from: number; to: number; expiresAt: number };
export type Room = {
  seatVersion: number;
  swap: Swap | null;
  code: string;
  size: number;
  revision: number;
  players: Player[];
  history: { from: number; to: number; points: number; time: number }[];
  me: { seat: number; ticket: string } | null;
};

export const codePattern = /^\d{8}$/;
export const roomPath = (code: string) => '/score/' + code;
export const displayCode = (code: string) => code.slice(0, 4) + ' ' + code.slice(4);
export const displayScore = (score: number) => score > 0 ? '+' + score : String(score);

export function saved(key: string) {
  try { return localStorage.getItem('score.' + key) || ''; } catch { return ''; }
}

export function save(key: string, value: string) {
  try { localStorage.setItem('score.' + key, value); } catch { /* Private browsing may disable persistence. */ }
}

let temporaryKey = '';
function playerKey() {
  const key = saved('identity') || temporaryKey;
  if (/^[0-9a-f]{32}$/.test(key)) return key;
  temporaryKey = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
  save('identity', temporaryKey);
  return temporaryKey;
}

export class RoomError extends Error {
  expired = false;
}

export async function requestRoom(path: string, body?: object, signal?: AbortSignal): Promise<Room> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = window.setTimeout(abort, 8000);
  signal?.addEventListener('abort', abort);
  try {
    const response = await fetch(buildApiUrl('/score/rooms' + path), {
      method: body ? 'POST' : 'GET',
      headers: { 'X-Score-Key': playerKey(), ...(body && { 'Content-Type': 'application/json' }) },
      body: body && JSON.stringify(body),
      signal: controller.signal,
    });
    const data = await response.json();
    if (!response.ok) {
      const error = new RoomError(typeof data.message === 'string' ? data.message : '请检查输入内容后重试');
      error.expired = response.status === 404;
      throw error;
    }
    return data;
  } catch (error) {
    if (error instanceof RoomError) throw error;
    throw new RoomError('连接中断，请检查网络后重试');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}
