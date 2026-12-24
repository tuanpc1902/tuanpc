import { useEffect, useState } from 'react';
import { useDataContext } from '~alias~/contexts/DataContext';
import { ENV_VARS, absoluteUrlOr } from '~alias~/lib/constants';
import { Panel, SaveBar, StatusPill } from '../../ui';
import { useProfileT } from './strings';
import { checkEmail, checkHttpsUrl, type FieldError } from './validate';
import './profile.styles.scss';

type FieldKey = 'CONTACT_EMAIL' | 'PROFILE_GITHUB_URL' | 'PROFILE_FB_URL';
type T = ReturnType<typeof useProfileT>;

const FIELDS: { key: FieldKey; kind: 'email' | 'url'; label: string; help: string; placeholder: string; inputMode: 'email' | 'url' }[] = [
  { key: 'CONTACT_EMAIL', kind: 'email', label: 'emailLabel', help: 'emailHelp', placeholder: 'emailPlaceholder', inputMode: 'email' },
  { key: 'PROFILE_GITHUB_URL', kind: 'url', label: 'githubLabel', help: 'githubHelp', placeholder: 'githubPlaceholder', inputMode: 'url' },
  { key: 'PROFILE_FB_URL', kind: 'url', label: 'facebookLabel', help: 'facebookHelp', placeholder: 'facebookPlaceholder', inputMode: 'url' },
];

const errorOf = (kind: 'email' | 'url', value: string): FieldError => (kind === 'email' ? checkEmail(value) : checkHttpsUrl(value));

export default function ProfileSection() {
  const to = useProfileT();
  const { constants, updateConstants } = useDataContext();
  const [drafts, setDrafts] = useState<Partial<Record<FieldKey, string>>>({});
  const [touched, setTouched] = useState<Partial<Record<FieldKey, boolean>>>({});
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  const saved = (key: FieldKey) => constants[key] ?? '';
  const valueOf = (key: FieldKey) => drafts[key] ?? saved(key);
  const changed = FIELDS.filter(({ key }) => drafts[key] !== undefined && drafts[key]!.trim() !== saved(key));
  const dirty = changed.length > 0;

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const setValue = (key: FieldKey, value: string) => {
    setStatus(null);
    setDrafts((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    const bad = FIELDS.filter(({ key, kind }) => errorOf(kind, valueOf(key)));
    if (bad.length > 0) {
      setTouched(Object.fromEntries(bad.map(({ key }) => [key, true])));
      setStatus({ tone: 'error', text: to('saveBlocked') });
      return;
    }
    setSaving(true);
    try {
      // Write straight to Firestore so a failure is shown, instead of relying on the delayed background sync
      const next: Record<string, string> = { ...constants };
      for (const { key } of changed) next[key] = valueOf(key).trim();
      const { constantsService } = await import('~alias~/lib/services/firestoreService');
      await constantsService.set({ ...next });
      for (const { key } of changed) updateConstants(key, next[key]);
      setDrafts({});
      setTouched({});
      setStatus({ tone: 'ok', text: to('savedOk') });
    } catch (error) {
      console.error('Error saving profile links:', error);
      setStatus({ tone: 'error', text: to('saveFailed') });
    } finally {
      setSaving(false);
    }
  };

  const handleDiscard = () => {
    setDrafts({});
    setTouched({});
    setStatus(null);
  };

  // What the homepage would show, using the same rules as the homepage itself
  const emailValue = valueOf('CONTACT_EMAIL').trim();
  const emailShown = emailValue !== '' && !checkEmail(emailValue);
  const linkPreview = (key: 'PROFILE_GITHUB_URL' | 'PROFILE_FB_URL') => {
    const value = valueOf(key).trim();
    const fallback = ENV_VARS[key];
    if (value && checkHttpsUrl(value)) return { state: 'invalid' as const, url: '' };
    const url = absoluteUrlOr(value, fallback);
    return { state: url ? ('shown' as const) : ('hidden' as const), url, fromDefault: !value && !!fallback };
  };
  const github = linkPreview('PROFILE_GITHUB_URL');
  const facebook = linkPreview('PROFILE_FB_URL');

  return (
    <div className="adm-profile">
      <Panel title={to('formTitle')} description={to('formHint')}>
        <div className="adm-profile-form">
          {FIELDS.map(({ key, kind, label, help, placeholder, inputMode }) => {
            const value = valueOf(key);
            const error = touched[key] || drafts[key] !== undefined ? errorOf(kind, value) : null;
            const showError = Boolean(error) && touched[key];
            const id = `profile-${key}`;
            return (
              <div className="adm-profile-field" key={key}>
                <label htmlFor={id}>{to(label as never)}</label>
                <p id={`${id}-help`}>{to(help as never)}</p>
                <input
                  id={id}
                  type={kind === 'email' ? 'email' : 'url'}
                  inputMode={inputMode}
                  autoComplete="off"
                  spellCheck={false}
                  value={value}
                  placeholder={to(placeholder as never)}
                  aria-invalid={showError || undefined}
                  aria-describedby={`${id}-help${showError ? ` ${id}-error` : ''}`}
                  onChange={(e) => setValue(key, e.target.value)}
                  onBlur={() => setTouched((prev) => ({ ...prev, [key]: true }))}
                />
                {showError && (
                  <p id={`${id}-error`} className="adm-profile-error">
                    {to(error === 'email' ? 'errEmail' : error === 'url' ? 'errUrl' : 'errLong')}
                  </p>
                )}
              </div>
            );
          })}
        </div>
        <p className="adm-profile-note">{to('cvNote')}</p>
      </Panel>

      <Panel title={to('previewTitle')} description={to('previewHint')}>
        <ul className="adm-preview" aria-live="polite">
          <PreviewRow
            name={to('previewEmail')}
            where={to('previewEmailWhere')}
            state={emailValue && !emailShown ? 'invalid' : emailShown ? 'shown' : 'hidden'}
            sample={<span className="adm-sample adm-sample-link">{emailValue}</span>}
            to={to}
          />
          <PreviewRow
            name={to('previewGithub')}
            where={to('previewGithubWhere')}
            state={github.state}
            sample={<span className="adm-sample adm-sample-button">GitHub</span>}
            note={github.fromDefault ? to('usesDefault', { url: github.url }) : undefined}
            to={to}
          />
          <PreviewRow
            name={to('previewFacebook')}
            where={to('previewFacebookWhere')}
            state={facebook.state}
            sample={<span className="adm-sample adm-sample-link">Facebook</span>}
            note={facebook.fromDefault ? to('usesDefault', { url: facebook.url }) : undefined}
            to={to}
          />
        </ul>
      </Panel>

      <p className="adm-profile-status" role="status">
        {status && <span className={`adm-profile-status-${status.tone}`}>{status.text}</span>}
      </p>

      <SaveBar
        dirty={dirty}
        saving={saving}
        onSave={handleSave}
        onDiscard={handleDiscard}
        labels={{
          unsaved: to('unsaved', { n: changed.length }),
          save: to('save'),
          saving: to('saving'),
          discard: to('discard'),
        }}
      />
    </div>
  );
}

function PreviewRow({
  name,
  where,
  state,
  sample,
  note,
  to,
}: {
  name: string;
  where: string;
  state: 'shown' | 'hidden' | 'invalid';
  sample: React.ReactNode;
  note?: string;
  to: T;
}) {
  return (
    <li className="adm-preview-row" data-state={state}>
      <div className="adm-preview-text">
        <strong>{name}</strong>
        <span>{where}</span>
        {note && <span>{note}</span>}
      </div>
      <div className="adm-preview-sample" aria-hidden={state !== 'shown'}>
        {state === 'shown' ? sample : null}
      </div>
      <StatusPill tone={state === 'shown' ? 'ok' : state === 'invalid' ? 'warn' : 'off'}>
        {state === 'shown' ? to('shown') : state === 'invalid' ? to('invalid') : to('hidden')}
      </StatusPill>
    </li>
  );
}
