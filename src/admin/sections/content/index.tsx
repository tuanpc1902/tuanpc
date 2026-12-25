import { useEffect, useMemo, useState } from 'react';
import { useDataContext } from '~alias~/contexts/DataContext';
import { useLanguageContext } from '~alias~/contexts/LanguageContext';
import { translations, type Language } from '~alias~/lib/translations';
import { EmptyState, Panel, SaveBar, StatusPill } from '../../ui';
import { GROUPS, OTHER_GROUP_ID, PLACEHOLDER_MEANING, otherKeys, placeholdersOf, type FieldDef } from './catalog';
import { useContentT } from './strings';
import './content.styles.scss';

const MAX_LENGTH = 5000;
const LANGS: Language[] = ['vi', 'en'];
const defaults = translations as unknown as Record<Language, Record<string, string>>;
const draftKey = (lang: Language, key: string) => `${lang}:${key}`;
const fold = (text: string) =>
  text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').toLowerCase();

interface Row extends FieldDef {
  group: string;
}

export default function ContentSection() {
  const to = useContentT();
  const { language } = useLanguageContext();
  const { translations: saved, updateTranslations } = useDataContext();
  const savedText = saved as unknown as Record<Language, Record<string, string>>;

  const [query, setQuery] = useState('');
  const [group, setGroup] = useState(GROUPS[0].id);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  const rows = useMemo<Row[]>(() => {
    const catalogued = GROUPS.flatMap((g) => g.fields.map((field) => ({ ...field, group: g.id })));
    const others = otherKeys().map((key) => ({
      key,
      label: { vi: key, en: key },
      group: OTHER_GROUP_ID,
    }));
    return [...catalogued, ...others];
  }, []);

  const valueOf = (lang: Language, key: string) => drafts[draftKey(lang, key)] ?? savedText[lang]?.[key] ?? defaults[lang][key];

  // A draft that equals what is saved is not a change
  const changes = useMemo(
    () =>
      Object.entries(drafts).filter(([id, value]) => {
        const [lang, key] = id.split(':') as [Language, string];
        return value !== (savedText[lang]?.[key] ?? defaults[lang][key]);
      }),
    [drafts, savedText]
  );
  const dirty = changes.length > 0;

  // Leaving the page with unsaved text would lose it
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const visible = useMemo(() => {
    // While searching, every section is searched, whichever chip is chosen
    const needle = fold(query.trim());
    return rows.filter((row) => {
      if (!needle) return group === 'all' || row.group === group;
      const haystack = [row.key, row.label.vi, row.label.en, savedText.vi?.[row.key], savedText.en?.[row.key]];
      return haystack.some((text) => text && fold(text).includes(needle));
    });
  }, [rows, group, query, savedText]);

  const setValue = (lang: Language, key: string, value: string) => {
    setStatus(null);
    setDrafts((prev) => ({ ...prev, [draftKey(lang, key)]: value }));
  };

  const emptyFields = changes.filter(([, value]) => !value.trim());

  const handleSave = async () => {
    if (emptyFields.length > 0) {
      setStatus({ tone: 'error', text: to('saveBlocked', { n: emptyFields.length }) });
      return;
    }
    setSaving(true);
    try {
      // Write straight to Firestore so a failure is shown, instead of relying on the delayed background sync
      const next: Record<Language, Record<string, string>> = { vi: { ...savedText.vi }, en: { ...savedText.en } };
      for (const [id, value] of changes) {
        const [lang, key] = id.split(':') as [Language, string];
        next[lang][key] = value;
      }
      const { translationsService } = await import('~alias~/lib/services/firestoreService');
      await translationsService.set(next);
      for (const [id, value] of changes) {
        const [lang, key] = id.split(':') as [Language, string];
        updateTranslations(lang, key, value);
      }
      setStatus({ tone: 'ok', text: to('savedOk', { n: changes.length }) });
      setDrafts({});
    } catch (error) {
      console.error('Error saving homepage text:', error);
      setStatus({ tone: 'error', text: to('saveFailed') });
    } finally {
      setSaving(false);
    }
  };

  const handleDiscard = () => {
    setDrafts({});
    setStatus(null);
  };

  const groupTitle = (id: string) =>
    id === OTHER_GROUP_ID ? to('otherTitle') : (GROUPS.find((g) => g.id === id)?.title[language] ?? id);

  const chips = [
    { id: 'all', label: to('allGroups') },
    ...GROUPS.map((g) => ({ id: g.id, label: g.title[language] })),
    { id: OTHER_GROUP_ID, label: to('otherTitle') },
  ];

  // Walk the visible rows once, starting a new block whenever the group changes
  const blocks: { id: string; rows: Row[] }[] = [];
  for (const row of visible) {
    const last = blocks[blocks.length - 1];
    if (last && last.id === row.group) last.rows.push(row);
    else blocks.push({ id: row.group, rows: [row] });
  }

  return (
    <div className="adm-content">
      <Panel className="adm-content-tools">
        <div className="adm-content-search">
          <label htmlFor="adm-content-q">{to('searchLabel')}</label>
          <div className="adm-content-search-box">
            <input
              id="adm-content-q"
              type="search"
              value={query}
              placeholder={to('searchPlaceholder')}
              autoComplete="off"
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button type="button" className="admin-btn" onClick={() => setQuery('')}>
                {to('clearSearch')}
              </button>
            )}
          </div>
        </div>
        <div role="group" aria-label={to('groupsLabel')} className="adm-content-chips">
          {chips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              className="adm-chip"
              aria-pressed={group === chip.id}
              onClick={() => setGroup(chip.id)}
            >
              {chip.label}
            </button>
          ))}
        </div>
        <p className="adm-content-count" role="status">
          {visible.length > 0 ? to('resultCount', { n: visible.length }) : ''}
          {status && <span className={`adm-content-status adm-content-status-${status.tone}`}> {status.text}</span>}
        </p>
      </Panel>

      {visible.length === 0 && (
        <EmptyState title={to('resultNone', { q: query.trim() })}>{to('resultNoneHint')}</EmptyState>
      )}

      {blocks.map((block) => {
        const def = GROUPS.find((g) => g.id === block.id);
        return (
          <Panel
            key={block.id}
            title={groupTitle(block.id)}
            description={def ? def.description[language] : to('otherDescription')}
          >
            <div className="adm-fields">
              {block.rows.map((row) => (
                <FieldRow
                  key={row.key}
                  row={row}
                  language={language}
                  valueOf={valueOf}
                  setValue={setValue}
                  showKey={block.id === OTHER_GROUP_ID}
                  to={to}
                />
              ))}
            </div>
          </Panel>
        );
      })}

      <SaveBar
        dirty={dirty}
        saving={saving}
        onSave={handleSave}
        onDiscard={handleDiscard}
        labels={{
          unsaved: to('unsaved', { n: changes.length }),
          save: to('save'),
          saving: to('saving'),
          discard: to('discard'),
        }}
      />
    </div>
  );
}

type T = ReturnType<typeof useContentT>;

function FieldRow({
  row,
  language,
  valueOf,
  setValue,
  showKey,
  to,
}: {
  row: Row;
  language: Language;
  valueOf: (lang: Language, key: string) => string;
  setValue: (lang: Language, key: string, value: string) => void;
  showKey: boolean;
  to: T;
}) {
  const name = row.label[language];
  const hint = row.hint?.[language];
  const customised = LANGS.some((lang) => valueOf(lang, row.key) !== defaults[lang][row.key]);

  return (
    <div className="adm-field" role="group" aria-labelledby={`f-${row.key}`}>
      <div className="adm-field-head">
        <h3 id={`f-${row.key}`}>{name}</h3>
        {customised && <StatusPill tone="warn">{to('customised')}</StatusPill>}
      </div>
      {showKey && (
        <p className="adm-field-hint">
          {to('otherKeyLabel')}: <code>{row.key}</code>
        </p>
      )}
      {hint && <p className="adm-field-hint">{hint}</p>}
      <div className="adm-field-cols">
        {LANGS.map((lang) => {
          const value = valueOf(lang, row.key);
          const base = defaults[lang][row.key];
          const langName = lang === 'vi' ? to('langVi') : to('langEn');
          const id = `t-${lang}-${row.key}`;
          const missing = placeholdersOf(base).filter((slot) => !value.includes(`{${slot}}`));
          const empty = !value.trim();
          const singleLine = base.length < 90 && !base.includes('\n');
          const rows = singleLine ? 1 : Math.min(9, Math.max(3, Math.ceil(value.length / 62)));
          const note = [
            empty && `${id}-empty`,
            ...missing.map((slot) => `${id}-slot-${slot}`),
          ].filter(Boolean).join(' ');
          return (
            <div className="adm-field-col" key={lang}>
              <label htmlFor={id}>{langName}</label>
              <textarea
                id={id}
                lang={lang}
                rows={rows}
                value={value}
                maxLength={MAX_LENGTH}
                aria-label={to('fieldLabel', { name, lang: langName })}
                aria-invalid={empty || undefined}
                aria-describedby={note || undefined}
                onChange={(e) => setValue(lang, row.key, singleLine ? e.target.value.replace(/\n/g, ' ') : e.target.value)}
                onKeyDown={(e) => {
                  if (singleLine && e.key === 'Enter') e.preventDefault();
                }}
              />
              {empty && (
                <p id={`${id}-empty`} className="adm-field-error">
                  {to('emptyError')}
                </p>
              )}
              {missing.map((slot) => (
                <p key={slot} id={`${id}-slot-${slot}`} className="adm-field-warn">
                  {to('slotMissing', {
                    slot: `{${slot}}`,
                    meaning: PLACEHOLDER_MEANING[slot]?.[language] ?? slot,
                  })}
                </p>
              ))}
              {value !== base && (
                <div className="adm-field-default">
                  <p>
                    <strong>{to('defaultLabel')}:</strong> <span lang={lang}>{base}</span>
                  </p>
                  <button
                    type="button"
                    className="admin-btn"
                    aria-label={to('restoreFor', { name, lang: langName })}
                    onClick={() => setValue(lang, row.key, base)}
                  >
                    {to('restore')}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
