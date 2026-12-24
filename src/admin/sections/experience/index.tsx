import { useEffect, useId, useMemo, useState } from 'react';
import { Modal, message } from 'antd';
import { ArrowDownOutlined, ArrowUpOutlined, DeleteOutlined, DownOutlined, PlusOutlined, UpOutlined } from '@ant-design/icons';
import { useDataContext } from '~alias~/contexts/DataContext';
import { useLanguageContext } from '~alias~/contexts/LanguageContext';
import { JOB_LIMITS, careerStart, experienceText, periodFromDates, sortJobs, type Job } from '~alias~/lib/profile';
import { validateJobs } from '~alias~/lib/utils/validation';
import ExperiencePreview from '~alias~/pages/home/Experience';
import { EmptyState, Panel, SaveBar, StatusPill } from '../../ui';
import { useExperienceT } from './strings';
import './experience.styles.scss';

type Lang = 'vi' | 'en';
type Localized = { vi: string; en: string };
type T = ReturnType<typeof useExperienceT>;

const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `job-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const emptyLocalized = (): Localized => ({ vi: '', en: '' });

const blankJob = (): Job => ({
  id: newId(),
  order: 0,
  company: '',
  period: emptyLocalized(),
  role: emptyLocalized(),
  highlights: [],
});

/**
 * Trim text, renumber `order` to match the list position and drop empty date fields (Firestore
 * rejects undefined). An empty period is built from the dates, so a job with dates needs no typing.
 */
const tidy = (jobs: Job[]): Job[] =>
  jobs.map((job, order) => {
    const start = job.start || undefined;
    const current = job.current === true && start ? true : undefined;
    const end = !current && start && job.end ? job.end : undefined;
    const dates = { start, end, current };
    const out: Job = {
      id: job.id,
      order,
      company: job.company.trim(),
      period: {
        vi: job.period.vi.trim() || periodFromDates(dates, 'vi'),
        en: job.period.en.trim() || periodFromDates(dates, 'en'),
      },
      role: { vi: job.role.vi.trim(), en: job.role.en.trim() },
      highlights: job.highlights
        .map((h) => ({ vi: h.vi.trim(), en: h.en.trim() }))
        .filter((h) => h.vi || h.en),
    };
    if (start) out.start = start;
    if (end) out.end = end;
    if (current) out.current = true;
    return out;
  });

/** A saved period that the dates would produce again is shown as empty, so editing the dates updates it. */
const toDraft = (jobs: Job[]): Job[] =>
  jobs.map((job) => ({
    ...job,
    period: {
      vi: job.period.vi === periodFromDates(job, 'vi') ? '' : job.period.vi,
      en: job.period.en === periodFromDates(job, 'en') ? '' : job.period.en,
    },
  }));

const monthLabel = (value: { year: number; month: number }, lang: Lang) =>
  lang === 'vi'
    ? `${String(value.month + 1).padStart(2, '0')}/${value.year}`
    : new Date(value.year, value.month, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: (ids: { id: string; describedBy?: string; invalid: boolean }) => React.ReactNode;
}) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div className="exp-field">
      <label className="exp-label" htmlFor={id}>{label}</label>
      {children({ id, describedBy, invalid: Boolean(error) })}
      {hint && !error && <p className="exp-hint" id={`${id}-hint`}>{hint}</p>}
      {error && <p className="exp-error" id={`${id}-error`} role="alert">{error}</p>}
    </div>
  );
}

interface CardProps {
  index: number;
  count: number;
  job: Job;
  isNew: boolean;
  open: boolean;
  showErrors: boolean;
  errors: Record<string, string>;
  tx: T;
  language: Lang;
  onToggle: () => void;
  onChange: (patch: Partial<Job>) => void;
  onMove: (delta: -1 | 1) => void;
  onRemove: () => void;
}

function JobCard({ index, count, job, isNew, open, showErrors, errors, tx, language, onToggle, onChange, onMove, onRemove }: CardProps) {
  const bodyId = useId();
  const prefix = `jobs.${index}.`;
  const hasError = showErrors && Object.keys(errors).some((key) => key.startsWith(prefix));

  const err = (path: string): string | undefined => {
    const code = showErrors ? errors[`${prefix}${path}`] : undefined;
    if (!code) return undefined;
    if (code === 'required') return path === 'start' ? tx('endNeedsStart') : tx('required');
    if (code === 'before-start') return tx('endBeforeStart');
    if (code === 'invalid' && (path === 'start' || path === 'end')) return tx('invalidMonth');
    if (code.startsWith('max:')) return tx('tooLong', { n: Number(code.slice(4)) });
    if (code.startsWith('At most')) return tx('tooMany', { n: JOB_LIMITS.maxHighlights });
    return tx('invalid');
  };

  const tidied = tidy([job])[0];
  const missingEnglish = !tidied.role.en || !tidied.period.en || tidied.highlights.some((h) => h.vi && !h.en);
  const name = job.company.trim() || tx('untitledCompany');
  const roleText = (job.role[language] || job.role.vi).trim() || tx('untitledRole');
  const periodText = tidied.period[language] || tidied.period.vi;

  const setLocalized = (field: 'period' | 'role', lang: Lang, value: string) =>
    onChange({ [field]: { ...job[field], [lang]: value } });
  const setHighlight = (hIndex: number, lang: Lang, value: string) =>
    onChange({ highlights: job.highlights.map((h, j) => (j === hIndex ? { ...h, [lang]: value } : h)) });

  const pair = (
    label: string,
    value: Localized,
    onValue: (lang: Lang, value: string) => void,
    path: string,
    options: { multiline?: boolean; placeholder?: Localized; warnEn?: boolean } = {}
  ) => (
    <div className="exp-pair">
      {(['vi', 'en'] as const).map((lang) => (
        <Field
          key={lang}
          label={`${label} (${lang === 'vi' ? tx('langVi') : tx('langEn')})`}
          error={err(`${path}.${lang}`)}
          hint={lang === 'en' && options.warnEn && !value.en.trim() ? tx('missingEnHint') : undefined}
        >
          {({ id, describedBy, invalid }) =>
            options.multiline ? (
              <textarea
                id={id}
                className="exp-input"
                rows={3}
                value={value[lang]}
                aria-invalid={invalid}
                aria-describedby={describedBy}
                onChange={(e) => onValue(lang, e.target.value)}
              />
            ) : (
              <input
                id={id}
                className="exp-input"
                value={value[lang]}
                placeholder={options.placeholder?.[lang]}
                aria-invalid={invalid}
                aria-describedby={describedBy}
                onChange={(e) => onValue(lang, e.target.value)}
              />
            )
          }
        </Field>
      ))}
    </div>
  );

  return (
    <li className={`exp-card${open ? ' is-open' : ''}${hasError ? ' has-error' : ''}`}>
      <div className="exp-card-head">
        <button type="button" className="exp-toggle" aria-expanded={open} aria-controls={bodyId} onClick={onToggle}>
          <span className="exp-number">{index + 1}</span>
          <span className="exp-summary">
            <strong>{roleText}</strong>
            <span>{name}{periodText ? ` · ${periodText}` : ''}</span>
          </span>
          <span className="exp-chevron" aria-hidden="true">{open ? <UpOutlined /> : <DownOutlined />}</span>
          <span className="exp-sr">{open ? tx('collapse') : tx('expand')}</span>
        </button>
        <div className="exp-tools">
          <button type="button" className="exp-icon" disabled={index === 0} onClick={() => onMove(-1)} aria-label={`${tx('up')}: ${name}`} title={tx('up')}>
            <ArrowUpOutlined />
          </button>
          <button type="button" className="exp-icon" disabled={index === count - 1} onClick={() => onMove(1)} aria-label={`${tx('down')}: ${name}`} title={tx('down')}>
            <ArrowDownOutlined />
          </button>
          <button type="button" className="exp-icon exp-icon-danger" onClick={onRemove} aria-label={`${tx('remove')}: ${name}`} title={tx('remove')}>
            <DeleteOutlined />
          </button>
        </div>
      </div>

      <div className="exp-pills">
        {hasError && <StatusPill tone="warn">{tx('pillError')}</StatusPill>}
        {isNew && <StatusPill tone="off">{tx('pillNew')}</StatusPill>}
        {!job.start && <StatusPill tone="warn">{tx('pillNoDate')}</StatusPill>}
        {missingEnglish && <StatusPill tone="warn">{tx('pillNoEn')}</StatusPill>}
        {job.highlights.length === 0 && <StatusPill tone="warn">{tx('pillNoHighlights')}</StatusPill>}
        {!hasError && job.start && !missingEnglish && job.highlights.length > 0 && <StatusPill tone="ok">{tx('pillReady')}</StatusPill>}
      </div>

      <div id={bodyId} className="exp-body" hidden={!open}>
        <Field label={tx('company')} error={err('company')}>
          {({ id, describedBy, invalid }) => (
            <input
              id={id}
              className="exp-input"
              value={job.company}
              aria-invalid={invalid}
              aria-describedby={describedBy}
              onChange={(e) => onChange({ company: e.target.value })}
            />
          )}
        </Field>

        {pair(tx('role'), job.role, (lang, v) => setLocalized('role', lang, v), 'role', { warnEn: true })}

        <fieldset className="exp-dates">
          <legend className="exp-label">{tx('dates')}</legend>
          <p className="exp-hint">{tx('datesHint')}</p>
          <div className="exp-date-row">
            <Field label={tx('start')} error={err('start')}>
              {({ id, describedBy, invalid }) => (
                <input
                  id={id}
                  type="month"
                  className="exp-input"
                  placeholder="YYYY-MM"
                  value={job.start ?? ''}
                  aria-invalid={invalid}
                  aria-describedby={describedBy}
                  onChange={(e) => onChange({ start: e.target.value || undefined })}
                />
              )}
            </Field>
            <Field label={tx('end')} error={err('end')}>
              {({ id, describedBy, invalid }) => (
                <input
                  id={id}
                  type="month"
                  className="exp-input"
                  placeholder="YYYY-MM"
                  disabled={job.current === true}
                  value={job.current ? '' : job.end ?? ''}
                  aria-invalid={invalid}
                  aria-describedby={describedBy}
                  onChange={(e) => onChange({ end: e.target.value || undefined })}
                />
              )}
            </Field>
          </div>
          <label className="exp-check">
            <input
              type="checkbox"
              checked={job.current === true}
              onChange={(e) => onChange({ current: e.target.checked || undefined, end: undefined })}
            />
            <span>{tx('current')}</span>
          </label>
        </fieldset>

        {pair(tx('period'), job.period, (lang, v) => setLocalized('period', lang, v), 'period', {
          placeholder: {
            vi: periodFromDates(tidied, 'vi') || tx('periodPlaceholderEmpty'),
            en: periodFromDates(tidied, 'en') || tx('periodPlaceholderEmpty'),
          },
        })}
        <p className="exp-hint exp-hint-tight">{tx('periodHint')}</p>

        <div className="exp-highlights">
          <span className="exp-label">{tx('highlights')}</span>
          {err('highlights') && <p className="exp-error" role="alert">{err('highlights')}</p>}
          {job.highlights.map((highlight, hIndex) => (
            <div key={hIndex} className="exp-highlight">
              {pair(tx('highlight', { n: hIndex + 1 }), highlight, (lang, v) => setHighlight(hIndex, lang, v), `highlights.${hIndex}`, { multiline: true, warnEn: true })}
              <button
                type="button"
                className="exp-icon exp-icon-danger"
                aria-label={tx('removeHighlight', { n: hIndex + 1 })}
                title={tx('removeHighlight', { n: hIndex + 1 })}
                onClick={() => onChange({ highlights: job.highlights.filter((_, j) => j !== hIndex) })}
              >
                <DeleteOutlined />
              </button>
            </div>
          ))}
          <button
            type="button"
            className="admin-btn"
            disabled={job.highlights.length >= JOB_LIMITS.maxHighlights}
            onClick={() => onChange({ highlights: [...job.highlights, emptyLocalized()] })}
          >
            <PlusOutlined /> {tx('addHighlight')}
          </button>
        </div>
      </div>
    </li>
  );
}

export default function ExperienceSection() {
  const tx = useExperienceT();
  const { language } = useLanguageContext();
  const { jobs, saveJobs, translations } = useDataContext();

  const [draft, setDraft] = useState<Job[]>(() => toDraft(jobs));
  const [openId, setOpenId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [previewLang, setPreviewLang] = useState<Lang>(language);

  const tidied = useMemo(() => tidy(draft), [draft]);
  const saved = useMemo(() => tidy(sortJobs(jobs)), [jobs]);
  const savedIds = useMemo(() => new Set(jobs.map((job) => job.id)), [jobs]);
  const dirty = JSON.stringify(tidied) !== JSON.stringify(saved);
  const errors = useMemo(() => validateJobs(tidied).errors, [tidied]);

  // Pick up changes from Firestore while nothing is being edited
  useEffect(() => {
    if (!dirty) setDraft(toDraft(sortJobs(jobs)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobs]);

  // Warn before closing or reloading the tab with unsaved edits
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const update = (index: number, patch: Partial<Job>) =>
    setDraft((prev) => prev.map((job, i) => (i === index ? { ...job, ...patch } : job)));

  const move = (index: number, delta: -1 | 1) =>
    setDraft((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  const add = () => {
    const job = blankJob();
    setDraft((prev) => [job, ...prev]);
    setOpenId(job.id);
  };

  const remove = (index: number) =>
    Modal.confirm({
      title: tx('removeTitle'),
      content: tx('removeText'),
      okText: tx('removeOk'),
      cancelText: tx('cancel'),
      okType: 'danger',
      onOk: () => setDraft((prev) => prev.filter((_, i) => i !== index)),
    });

  const discard = () =>
    Modal.confirm({
      title: tx('discardTitle'),
      content: tx('discardText'),
      okText: tx('discard'),
      cancelText: tx('cancel'),
      onOk: () => {
        setDraft(toDraft(sortJobs(jobs)));
        setShowErrors(false);
      },
    });

  const save = async () => {
    setShowErrors(true);
    if (!validateJobs(tidied).valid) {
      const first = Number(Object.keys(errors).find((key) => key.startsWith('jobs.') && key.split('.')[1])?.split('.')[1]);
      if (Number.isInteger(first) && draft[first]) setOpenId(draft[first].id);
      message.error(tx('fixErrors'));
      return;
    }
    setSaving(true);
    try {
      await saveJobs(tidied);
      setDraft(toDraft(tidied));
      setShowErrors(false);
      message.success(tx('saved'));
    } catch (error) {
      console.error('Error saving experience:', error);
      const { code, message: reason } = error as { code?: string; message?: string };
      message.error(`${tx('saveFailed')}: ${code === 'permission-denied' ? tx('permission') : reason || ''}`.trim(), 6);
    } finally {
      setSaving(false);
    }
  };

  const start = careerStart(tidied);
  const hasDatedJob = tidied.some((job) => job.start);
  const previewT = (key: keyof typeof translations.vi) => translations[previewLang]?.[key] || translations.vi[key] || '';
  const full = draft.length >= JOB_LIMITS.maxJobs;

  return (
    <div className="exp-page">
      <Panel title={tx('yearsTitle')}>
        <p className="exp-years">
          <strong>{experienceText(language, new Date(), tidied) || tx('yearsNone')}</strong>
        </p>
        <p className="exp-hint">
          {tx(hasDatedJob ? 'yearsFromJobs' : 'yearsDefault', { month: monthLabel(start, language) })}
        </p>
      </Panel>

      <Panel
        title={tx('listTitle')}
        description={tx('listText')}
        extra={
          <div className="exp-extra">
            <StatusPill tone={draft.length ? 'ok' : 'off'}>{tx('count', { n: draft.length, max: JOB_LIMITS.maxJobs })}</StatusPill>
            <button type="button" className="admin-btn admin-btn-primary" disabled={full} onClick={add}>
              <PlusOutlined /> {tx('add')}
            </button>
          </div>
        }
      >
        {full && <p className="exp-hint">{tx('full', { max: JOB_LIMITS.maxJobs })}</p>}
        {errors.jobs && showErrors && <p className="exp-error" role="alert">{tx('tooMany', { n: JOB_LIMITS.maxJobs })}</p>}
        {draft.length === 0 ? (
          <EmptyState
            title={tx('emptyTitle')}
            action={
              <button type="button" className="admin-btn admin-btn-primary" onClick={add}>
                <PlusOutlined /> {tx('add')}
              </button>
            }
          >
            {tx('emptyText')}
          </EmptyState>
        ) : (
          <ol className="exp-list">
            {draft.map((job, index) => (
              <JobCard
                key={job.id}
                index={index}
                count={draft.length}
                job={job}
                isNew={!savedIds.has(job.id)}
                open={openId === job.id}
                showErrors={showErrors}
                errors={errors}
                tx={tx}
                language={language}
                onToggle={() => setOpenId((current) => (current === job.id ? null : job.id))}
                onChange={(patch) => update(index, patch)}
                onMove={(delta) => move(index, delta)}
                onRemove={() => remove(index)}
              />
            ))}
          </ol>
        )}
      </Panel>

      <Panel
        title={tx('previewTitle')}
        description={tx('previewText')}
        extra={
          <div className="exp-segment" role="group" aria-label={tx('previewLang')}>
            {(['vi', 'en'] as const).map((lang) => (
              <button key={lang} type="button" aria-pressed={previewLang === lang} onClick={() => setPreviewLang(lang)}>
                {lang === 'vi' ? 'Tiếng Việt' : 'English'}
              </button>
            ))}
          </div>
        }
      >
        {tidied.length === 0 ? (
          <p className="exp-hint">{tx('previewEmpty')}</p>
        ) : (
          <div className="home exp-preview" lang={previewLang} data-testid="experience-preview">
            <ExperiencePreview jobs={tidied} language={previewLang} t={previewT} />
          </div>
        )}
      </Panel>

      <SaveBar
        dirty={dirty}
        saving={saving}
        onSave={save}
        onDiscard={discard}
        labels={{ unsaved: tx('unsaved'), save: tx('save'), saving: tx('saving'), discard: tx('discard') }}
      />
    </div>
  );
}
