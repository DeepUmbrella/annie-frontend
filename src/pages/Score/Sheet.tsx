import { useEffect, useRef, type ReactNode } from 'react';
import { CloseOutlined } from '@ant-design/icons';

type Props = { title: string; close: () => void; children: ReactNode; busy?: boolean };

export default function Sheet({ title, close, children, busy }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
    };
  }, []);
  return (
    <dialog ref={ref} className="sc-sheet" aria-label={title}
      onCancel={e => { e.preventDefault(); if (!busy) close(); }}
      onClick={e => { if (e.target === ref.current && !busy) close(); }}>
      <div className="sc-sheet-body">
        <div className="sc-row sc-sheet-heading">
          <h2>{title}</h2>
          <button className="sc-icon" disabled={busy} onClick={close} aria-label="关闭"><CloseOutlined /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
