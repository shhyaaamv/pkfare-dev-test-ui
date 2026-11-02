import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { CloseIcon } from '../../assets/icons';

/** Uses the designer's global .modal-backdrop / .modal classes (base.css) so it matches popovers and drawer. */
export function Modal({ open, onClose, title, actions, className, children }: { open: boolean; onClose: () => void; title?: ReactNode; actions?: ReactNode; className?: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  // portal: the header has backdrop-filter, which would make position:fixed relative to the header
  return createPortal(
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className={className ? `modal ${className}` : 'modal'} role="dialog" aria-modal="true" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal__header"><strong>{title}</strong><span className="modal__actions" style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-1)' }}>{actions}<button className="btn btn-icon btn-sm" onClick={onClose} aria-label="Close" title="Close"><CloseIcon size={16} /></button></span></div>
        <div className="modal__body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
