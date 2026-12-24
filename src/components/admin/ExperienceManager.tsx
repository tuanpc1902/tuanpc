import { memo, useEffect, useMemo, useState } from 'react';
import { Alert, Button, Card, Empty, Input, Modal, Space, Tag, message } from 'antd';
import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  DeleteOutlined,
  PlusOutlined,
  SaveOutlined,
  UndoOutlined,
} from '@ant-design/icons';
import { useDataContext } from '~alias~/contexts/DataContext';
import { useLanguageContext } from '~alias~/contexts/LanguageContext';
import { JOB_LIMITS, type Job } from '~alias~/lib/profile';
import { validateJobs } from '~alias~/lib/utils/validation';
import './ExperienceManager.styles.scss';

type Lang = 'vi' | 'en';
type Localized = { vi: string; en: string };

// Admin copy lives here (not in translations.ts) so it stays out of the homepage bundle
const COPY = {
  vi: {
    intro: 'Kinh nghiệm làm việc hiển thị ở trang chủ. Mới nhất ở trên cùng. Khi chưa có mục nào, trang chủ ẩn phần Kinh nghiệm.',
    add: 'Thêm công việc',
    save: 'Lưu',
    saved: 'Đã lưu',
    saveFailed: 'Lưu thất bại',
    discard: 'Hoàn tác',
    discardTitle: 'Hoàn tác các thay đổi chưa lưu?',
    discardText: 'Các chỉnh sửa chưa lưu sẽ mất.',
    remove: 'Xóa',
    removeJobTitle: 'Xóa công việc này?',
    removeJobText: 'Công việc chỉ biến mất khỏi trang chủ sau khi bạn bấm Lưu.',
    cancel: 'Hủy',
    up: 'Chuyển lên',
    down: 'Chuyển xuống',
    job: 'Công việc',
    untitled: 'Chưa có tên công ty',
    company: 'Công ty',
    period: 'Thời gian',
    role: 'Vị trí',
    highlights: 'Thành tựu / công việc chính',
    highlight: 'Ý',
    addHighlight: 'Thêm ý',
    unsaved: 'Có thay đổi chưa lưu. Bấm Lưu để đưa lên trang chủ.',
    empty: 'Chưa có công việc nào. Trang chủ đang ẩn phần Kinh nghiệm.',
    missingEn: 'Thiếu tiếng Anh',
    missingEnHint: 'Bản tiếng Anh sẽ hiện tiếng Việt cho đến khi bạn nhập.',
    fixErrors: 'Không thể lưu, hãy sửa các ô báo lỗi',
    permission: 'Bạn chưa có quyền ghi. Chủ site cần chạy "firebase deploy --only firestore:rules" và tài khoản phải là admin.',
    required: 'Bắt buộc nhập',
    tooLong: (n: number) => `Tối đa ${n} ký tự`,
    tooMany: (n: number) => `Tối đa ${n}`,
    invalid: 'Giá trị không hợp lệ',
    placeholderPeriod: { vi: 'Ví dụ: 03/2022 - nay', en: 'Ví dụ (tiếng Anh): Mar 2022 - present' },
  },
  en: {
    intro: 'Work experience shown on the homepage, newest first. While the list is empty, the homepage hides the Experience section.',
    add: 'Add job',
    save: 'Save',
    saved: 'Saved',
    saveFailed: 'Save failed',
    discard: 'Discard',
    discardTitle: 'Discard unsaved changes?',
    discardText: 'Your unsaved edits will be lost.',
    remove: 'Delete',
    removeJobTitle: 'Delete this job?',
    removeJobText: 'It leaves the homepage only after you press Save.',
    cancel: 'Cancel',
    up: 'Move up',
    down: 'Move down',
    job: 'Job',
    untitled: 'No company name yet',
    company: 'Company',
    period: 'Period',
    role: 'Role',
    highlights: 'Highlights',
    highlight: 'Item',
    addHighlight: 'Add highlight',
    unsaved: 'You have unsaved changes. Press Save to publish them to the homepage.',
    empty: 'No jobs yet. The homepage is hiding the Experience section.',
    missingEn: 'English missing',
    missingEnHint: 'The English page shows the Vietnamese text until you fill this in.',
    fixErrors: 'Cannot save, fix the fields marked in red',
    permission: 'Write access denied. The owner must run "firebase deploy --only firestore:rules" and the account must be an admin.',
    required: 'Required',
    tooLong: (n: number) => `At most ${n} characters`,
    tooMany: (n: number) => `At most ${n}`,
    invalid: 'Invalid value',
    placeholderPeriod: { vi: 'e.g. 03/2022 - nay', en: 'e.g. Mar 2022 - present' },
  },
} as const;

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

/** Trim text and renumber order so it always matches the list position */
const tidy = (jobs: Job[]): Job[] =>
  jobs.map((job, order) => ({
    id: job.id,
    order,
    company: job.company.trim(),
    period: { vi: job.period.vi.trim(), en: job.period.en.trim() },
    role: { vi: job.role.vi.trim(), en: job.role.en.trim() },
    highlights: job.highlights
      .map((h) => ({ vi: h.vi.trim(), en: h.en.trim() }))
      .filter((h) => h.vi || h.en),
  }));

const missingEnglish = (job: Job) =>
  !job.period.en.trim() || !job.role.en.trim() || job.highlights.some((h) => h.vi.trim() && !h.en.trim());

function ExperienceManager() {
  const { language } = useLanguageContext();
  const { jobs, saveJobs } = useDataContext();
  const c = COPY[language === 'en' ? 'en' : 'vi'];

  const [draft, setDraft] = useState<Job[]>(jobs);
  const [saving, setSaving] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  const dirty = useMemo(() => JSON.stringify(tidy(draft)) !== JSON.stringify(tidy(jobs)), [draft, jobs]);

  // Pick up changes from Firestore while the form is untouched
  useEffect(() => {
    if (!dirty) setDraft(jobs);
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

  const errors = useMemo(() => validateJobs(tidy(draft)).errors, [draft]);

  const errorText = (path: string): string | undefined => {
    const code = errors[path];
    if (!showErrors || !code) return undefined;
    if (code === 'required') return c.required;
    if (code.startsWith('max:')) return c.tooLong(Number(code.slice(4)));
    if (code.startsWith('At most')) return c.tooMany(path.endsWith('highlights') ? JOB_LIMITS.maxHighlights : JOB_LIMITS.maxJobs);
    return c.invalid;
  };

  const updateJob = (index: number, patch: Partial<Job>) =>
    setDraft((prev) => prev.map((job, i) => (i === index ? { ...job, ...patch } : job)));

  const setLocalized = (index: number, field: 'period' | 'role', lang: Lang, value: string) =>
    setDraft((prev) =>
      prev.map((job, i) => (i === index ? { ...job, [field]: { ...job[field], [lang]: value } } : job))
    );

  const setHighlight = (index: number, hIndex: number, lang: Lang, value: string) =>
    setDraft((prev) =>
      prev.map((job, i) =>
        i === index
          ? { ...job, highlights: job.highlights.map((h, j) => (j === hIndex ? { ...h, [lang]: value } : h)) }
          : job
      )
    );

  const move = (index: number, delta: -1 | 1) =>
    setDraft((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  const removeJob = (index: number) =>
    Modal.confirm({
      title: c.removeJobTitle,
      content: c.removeJobText,
      okText: c.remove,
      cancelText: c.cancel,
      okType: 'danger',
      onOk: () => setDraft((prev) => prev.filter((_, i) => i !== index)),
    });

  const discard = () =>
    Modal.confirm({
      title: c.discardTitle,
      content: c.discardText,
      okText: c.discard,
      cancelText: c.cancel,
      onOk: () => {
        setDraft(jobs);
        setShowErrors(false);
      },
    });

  const handleSave = async () => {
    setShowErrors(true);
    const tidied = tidy(draft);
    if (!validateJobs(tidied).valid) {
      message.error(c.fixErrors);
      return;
    }
    setSaving(true);
    try {
      await saveJobs(tidied);
      setDraft(tidied);
      setShowErrors(false);
      message.success(c.saved);
    } catch (error) {
      console.error('Error saving experience:', error);
      const { code, message: reason } = error as { code?: string; message?: string };
      message.error(`${c.saveFailed}: ${code === 'permission-denied' ? c.permission : reason || ''}`.trim(), 6);
    } finally {
      setSaving(false);
    }
  };

  const pair = (
    label: string,
    value: Localized,
    onChange: (lang: Lang, value: string) => void,
    path: string,
    options: { multiline?: boolean; placeholder?: Localized } = {}
  ) => (
    <div className="experience-field">
      <span className="experience-label">{label}</span>
      <div className="experience-pair">
        {(['vi', 'en'] as const).map((lang) => {
          const error = errorText(`${path}.${lang}`);
          const warnEn = lang === 'en' && !error && !value.en.trim();
          const Field = options.multiline ? Input.TextArea : Input;
          return (
            <div key={lang} className="experience-input">
              <Field
                value={value[lang]}
                status={error ? 'error' : warnEn ? 'warning' : undefined}
                placeholder={options.placeholder?.[lang]}
                onChange={(e) => onChange(lang, e.target.value)}
                aria-label={`${label} (${lang === 'vi' ? 'Tiếng Việt' : 'English'})`}
                {...(options.multiline ? { autoSize: { minRows: 2, maxRows: 6 } } : {})}
              />
              <span className="experience-lang">{lang.toUpperCase()}</span>
              {error && <div className="experience-error" role="alert">{error}</div>}
              {warnEn && <div className="experience-warn">{c.missingEnHint}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="experience-manager">
      <p className="experience-intro">{c.intro}</p>

      <div className="experience-toolbar">
        <Button
          type="primary"
          icon={<PlusOutlined />}
          disabled={draft.length >= JOB_LIMITS.maxJobs}
          onClick={() => setDraft((prev) => [blankJob(), ...prev])}
        >
          {c.add}
        </Button>
        <Space>
          <Button icon={<UndoOutlined />} disabled={!dirty || saving} onClick={discard}>{c.discard}</Button>
          <Button type="primary" icon={<SaveOutlined />} loading={saving} disabled={!dirty} onClick={handleSave}>
            {c.save}
          </Button>
        </Space>
      </div>

      {dirty && <Alert className="experience-unsaved" type="warning" showIcon message={c.unsaved} />}
      {errorText('jobs') && <Alert type="error" showIcon message={errorText('jobs')} />}

      {draft.length === 0 && <Empty description={c.empty} />}

      <div className="experience-list">
        {draft.map((job, index) => (
          <Card
            key={job.id}
            className="experience-card"
            title={
              <span className="experience-card-title">
                {c.job} {index + 1}: {job.company.trim() || c.untitled}
                {missingEnglish(job) && <Tag color="warning">{c.missingEn}</Tag>}
              </span>
            }
            extra={
              <Space>
                <Button size="small" icon={<ArrowUpOutlined />} disabled={index === 0} onClick={() => move(index, -1)} aria-label={c.up} title={c.up} />
                <Button size="small" icon={<ArrowDownOutlined />} disabled={index === draft.length - 1} onClick={() => move(index, 1)} aria-label={c.down} title={c.down} />
                <Button size="small" danger icon={<DeleteOutlined />} onClick={() => removeJob(index)} aria-label={c.remove} title={c.remove} />
              </Space>
            }
          >
            <div className="experience-field">
              <span className="experience-label">{c.company}</span>
              <Input
                value={job.company}
                status={errorText(`jobs.${index}.company`) ? 'error' : undefined}
                onChange={(e) => updateJob(index, { company: e.target.value })}
                aria-label={c.company}
              />
              {errorText(`jobs.${index}.company`) && (
                <div className="experience-error" role="alert">{errorText(`jobs.${index}.company`)}</div>
              )}
            </div>

            {pair(c.period, job.period, (lang, v) => setLocalized(index, 'period', lang, v), `jobs.${index}.period`, { placeholder: c.placeholderPeriod })}
            {pair(c.role, job.role, (lang, v) => setLocalized(index, 'role', lang, v), `jobs.${index}.role`)}

            <div className="experience-highlights">
              <span className="experience-label">{c.highlights}</span>
              {errorText(`jobs.${index}.highlights`) && (
                <div className="experience-error" role="alert">{errorText(`jobs.${index}.highlights`)}</div>
              )}
              {job.highlights.map((highlight, hIndex) => (
                <div key={hIndex} className="experience-highlight">
                  {pair(`${c.highlight} ${hIndex + 1}`, highlight, (lang, v) => setHighlight(index, hIndex, lang, v), `jobs.${index}.highlights.${hIndex}`, { multiline: true })}
                  <Button
                    size="small"
                    danger
                    icon={<DeleteOutlined />}
                    aria-label={`${c.remove} ${c.highlight} ${hIndex + 1}`}
                    onClick={() =>
                      updateJob(index, { highlights: job.highlights.filter((_, j) => j !== hIndex) })
                    }
                  />
                </div>
              ))}
              <Button
                size="small"
                icon={<PlusOutlined />}
                disabled={job.highlights.length >= JOB_LIMITS.maxHighlights}
                onClick={() => updateJob(index, { highlights: [...job.highlights, emptyLocalized()] })}
              >
                {c.addHighlight}
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export default memo(ExperienceManager);
