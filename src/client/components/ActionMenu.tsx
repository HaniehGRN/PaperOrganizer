import { Ellipsis } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';

export function ActionMenu({ label, children }: { label: string; children: ReactNode }) {
  const details = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);

  useEffect(() => {
    function closeOutside(event: PointerEvent) {
      if (details.current?.open && !details.current.contains(event.target as Node)) details.current.open = false;
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || !details.current?.open) return;
      event.preventDefault();
      details.current.open = false;
      trigger.current?.focus();
    }
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  return <details className="action-menu" ref={details} onBlur={event => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
  }}>
    <summary className="icon-button action-menu-trigger" ref={trigger} aria-label={label} title={label}>
      <Ellipsis size={19} aria-hidden="true" />
    </summary>
    <div className="action-menu-panel" onClick={event => {
      const action = (event.target as Element).closest('button, a[href]');
      if (action && details.current) {
        details.current.open = false;
        trigger.current?.focus();
      }
    }}>{children}</div>
  </details>;
}
