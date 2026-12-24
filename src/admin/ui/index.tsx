import type { ReactNode } from 'react';
import './ui.styles.scss';

/** A titled block on an admin page. Sections build their screens out of panels. */
export function Panel({
  title,
  description,
  extra,
  children,
  className = '',
}: {
  title?: ReactNode;
  description?: ReactNode;
  extra?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section className={`admin-panel ${className}`.trim()}>
      {(title || extra) && (
        <header className="admin-panel-head">
          <div>
            {title && <h2 className="admin-panel-title">{title}</h2>}
            {description && <p className="admin-panel-description">{description}</p>}
          </div>
          {extra && <div className="admin-panel-extra">{extra}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export type PillTone = 'ok' | 'warn' | 'off';

/** A short state label. The text always says the state; colour only backs it up. */
export function StatusPill({ tone, children }: { tone: PillTone; children: ReactNode }) {
  return <span className={`admin-pill admin-pill-${tone}`}>{children}</span>;
}

/** What to show when there is nothing yet: say what is missing and offer the next step. */
export function EmptyState({
  title,
  children,
  action,
}: {
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="admin-empty">
      <p className="admin-empty-title">{title}</p>
      {children && <p className="admin-empty-text">{children}</p>}
      {action && <div className="admin-empty-action">{action}</div>}
    </div>
  );
}

/**
 * Sticks to the bottom of the screen while a form has unsaved changes, so saving is always in
 * reach. Pass the already translated labels.
 */
export function SaveBar({
  dirty,
  saving,
  onSave,
  onDiscard,
  labels,
}: {
  dirty: boolean;
  saving?: boolean;
  onSave: () => void;
  onDiscard: () => void;
  labels: { unsaved: string; save: string; saving: string; discard: string };
}) {
  if (!dirty) return null;
  return (
    <div className="admin-savebar" role="region" aria-label={labels.unsaved}>
      <p>{labels.unsaved}</p>
      <div className="admin-savebar-actions">
        <button type="button" className="admin-btn" onClick={onDiscard} disabled={saving}>
          {labels.discard}
        </button>
        <button type="button" className="admin-btn admin-btn-primary" onClick={onSave} disabled={saving}>
          {saving ? labels.saving : labels.save}
        </button>
      </div>
    </div>
  );
}
