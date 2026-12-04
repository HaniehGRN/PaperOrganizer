import { X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

const focusable = 'button:not([disabled]), a[href], input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]';

export function Modal({ title, children, onClose, wide = false }: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const headingId = useId();
  const dialog = useRef<HTMLElement>(null);
  const [returnTo] = useState(() => document.activeElement as HTMLElement | null);

  useEffect(() => {
    const panel = dialog.current;
    if (panel && !panel.contains(document.activeElement)) panel.focus();
    return () => {
      if (!panel?.isConnected && returnTo?.isConnected && document.activeElement === document.body) returnTo.focus();
    };
  }, [returnTo]);

  return <div className="modal-backdrop" role="presentation" onMouseDown={event => {
    if (event.target === event.currentTarget) onClose();
  }}>
    <section ref={dialog} className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true"
      aria-labelledby={headingId} tabIndex={-1} onKeyDown={event => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          onClose();
          return;
        }
        if (event.key !== 'Tab') return;
        const items = [...event.currentTarget.querySelectorAll<HTMLElement>(focusable)]
          .filter(item => item.tabIndex >= 0 && !item.closest('[hidden]') && item.getClientRects().length > 0);
        const first = items[0];
        const last = items.at(-1);
        const current = document.activeElement;
        if (!first || (event.shiftKey && (current === first || !items.includes(current as HTMLElement))) ||
          (!event.shiftKey && current === last)) {
          event.preventDefault();
          (event.shiftKey ? last : first)?.focus();
        }
      }}>
      <header><h2 id={headingId}>{title}</h2><button type="button" className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={18} /></button></header>
      {children}
    </section>
  </div>;
}
