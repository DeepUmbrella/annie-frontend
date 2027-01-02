import { useEffect, useRef, useState } from 'react';
import { PictureOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { roomPath } from './api';

// Only extract the room code. Never follow arbitrary URLs from a camera frame.
function invitation(data: string) {
  try {
    const url = new URL(data);
    if (url.origin !== location.origin) return;
    return /^\/score\/(\d{8})\/?$/.exec(url.pathname)?.[1];
  } catch { return; }
}

async function decode(source: CanvasImageSource, width: number, height: number) {
  const scale = Math.min(1, 960 / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  const { default: jsQR } = await import('jsqr');
  const result = jsQR(pixels.data, pixels.width, pixels.height, { inversionAttempts: 'dontInvert' });
  return result && invitation(result.data);
}

export default function Scanner({ onManual }: { onManual: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [noCamera, setNoCamera] = useState(false);
  const [hint, setHint] = useState('将房间二维码对准镜头');
  const navigate = useNavigate();

  useEffect(() => {
    const element = video.current!;
    let cancelled = false;
    let stream: MediaStream | undefined;
    let timer: number;
    const stop = () => stream?.getTracks().forEach(track => track.stop());
    async function scan() {
      if (cancelled) return;
      if (element.readyState >= 2 && !document.hidden) {
        const code = await decode(element, element.videoWidth, element.videoHeight);
        if (cancelled) return;
        if (code) {
          stop();
          void navigate(roomPath(code));
          return;
        }
      }
      timer = window.setTimeout(() => void scan().catch(failed), 240);
    }
    function failed() {
      stop();
      if (!cancelled) {
        setNoCamera(true);
        setHint('无法使用相机，请从相册识别或输入房间号');
      }
    }
    async function start() {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (cancelled) return stop();
      element.srcObject = stream;
      await element.play();
      await scan();
    }
    void start().catch(failed);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      stop();
      element.srcObject = null;
    };
  }, [navigate]);

  async function fromFile(file: File) {
    const image = new Image();
    const url = URL.createObjectURL(file);
    try {
      image.src = url;
      await image.decode();
      const code = await decode(image, image.naturalWidth, image.naturalHeight);
      if (!video.current) return;
      if (code) void navigate(roomPath(code));
      else setHint('未识别到圆桌计分的房间码，请重选图片');
    } catch {
      setHint('无法识别图片，请输入房间号');
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  return (
    <>
      <div className="sc-camera" hidden={noCamera}><video ref={video} playsInline muted /></div>
      <p className="sc-tip" role="status">{hint}</p>
      <label className="sc-action sc-secondary">
        <PictureOutlined /> 从相册识别
        <input type="file" accept="image/*" className="sr-only" onChange={event => {
          const file = event.target.files?.[0];
          if (file) void fromFile(file);
          event.target.value = '';
        }} />
      </label>
      <button className="sc-text" onClick={onManual}>输入房间号</button>
    </>
  );
}
