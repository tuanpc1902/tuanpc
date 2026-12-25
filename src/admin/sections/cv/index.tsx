import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useDataContext } from '~alias~/contexts/DataContext';
import { useLanguageContext } from '~alias~/contexts/LanguageContext';
import { EmptyState, Panel, StatusPill } from '../../ui';
import { checkCvFile, formatBytes, hasPdfSignature, MAX_CV_BYTES } from './cvFile';
import { useCvT } from './strings';
import './cv.styles.scss';

// react-pdf is heavy, so it loads only when a preview is opened
const PdfPreview = lazy(() => import('./PdfPreview'));
const loadStorage = () => import('./cvStorage');

type StoredCv = import('./cvStorage').StoredCv;
type Picked = { name: string; size: number; bytes: Uint8Array };

export default function CvSection() {
  const tc = useCvT();
  const { language } = useLanguageContext();
  const { constants, updateConstants } = useDataContext();
  const shown = Boolean(constants.CV_URL);

  const [stored, setStored] = useState<StoredCv | null | undefined>(undefined); // undefined: still checking
  const [configured, setConfigured] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [fileError, setFileError] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showStored, setShowStored] = useState(false);
  const [storedUrl, setStoredUrl] = useState('');
  const [status, setStatus] = useState<{ text: string; error: boolean } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const say = (text: string, error = false) => setStatus({ text, error });

  useEffect(() => {
    let cancelled = false;
    loadStorage()
      .then(async (mod) => {
        if (!mod.storageConfigured()) {
          if (!cancelled) setConfigured(false);
          return;
        }
        const info = await mod.getStoredCv();
        if (!cancelled) setStored(info);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const onPick = useCallback(
    async (file: File | undefined) => {
      setStatus(null);
      if (!file) return;
      const problem = checkCvFile(file);
      if (problem) {
        setPicked(null);
        setFileError(
          problem === 'tooBig'
            ? tc('errTooBig', { size: formatBytes(file.size) })
            : problem === 'empty'
              ? tc('errEmpty')
              : tc('errNotPdf')
        );
        return;
      }
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (bytes.length > MAX_CV_BYTES) throw new Error('size');
        if (!hasPdfSignature(bytes)) {
          setPicked(null);
          setFileError(tc('errSignature'));
          return;
        }
        setFileError('');
        setPicked({ name: file.name, size: file.size, bytes });
      } catch {
        setPicked(null);
        setFileError(tc('errRead'));
      }
    },
    [tc]
  );

  const clearPicked = () => {
    setPicked(null);
    setFileError('');
    if (input.current) input.current.value = '';
  };

  const upload = async (show: boolean) => {
    if (!picked) return;
    setBusy(true);
    setProgress(0);
    setStatus(null);
    try {
      const mod = await loadStorage();
      const info = await mod.uploadCv(picked.bytes, setProgress);
      setStored(info);
      setShowStored(false);
      setStoredUrl('');
      if (show) updateConstants('CV_URL', await mod.getCvUrl(info.generation));
      say(show ? tc('uploadedShown') : tc('uploaded'));
      clearPicked();
    } catch {
      say(tc('uploadFailed'), true);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const toggle = async () => {
    if (!stored) return;
    setBusy(true);
    setStatus(null);
    try {
      if (shown) {
        updateConstants('CV_URL', '');
        say(tc('hidden'));
      } else {
        const mod = await loadStorage();
        updateConstants('CV_URL', await mod.getCvUrl(stored.generation));
        say(tc('shown'));
      }
    } catch {
      say(tc('actionFailed'), true);
    } finally {
      setBusy(false);
    }
  };

  const openStoredPreview = async () => {
    if (showStored) return setShowStored(false);
    setBusy(true);
    try {
      const mod = await loadStorage();
      if (stored) setStoredUrl(await mod.getCvUrl(stored.generation));
      setShowStored(true);
    } catch {
      say(tc('actionFailed'), true);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const mod = await loadStorage();
      await mod.deleteCv();
      updateConstants('CV_URL', '');
      setStored(null);
      setShowStored(false);
      setConfirmDelete(false);
      say(tc('removed'));
    } catch {
      say(tc('actionFailed'), true);
    } finally {
      setBusy(false);
    }
  };

  const previewLabels = {
    loading: tc('previewLoading'),
    failed: tc('previewFailed'),
    pages: (n: number) => tc('previewPages', { n }),
  };

  if (!configured) return <EmptyState title={tc('notConfigured')}>{tc('notConfiguredText')}</EmptyState>;
  if (loadError) return <EmptyState title={tc('loadFailed')} />;
  if (stored === undefined) return <p className="cv-loading" role="status">{tc('loading')}</p>;

  const pill = stored ? (
    <StatusPill tone={shown ? 'ok' : 'off'}>{shown ? tc('stateShown') : tc('stateHidden')}</StatusPill>
  ) : (
    <StatusPill tone="off">{tc('stateNone')}</StatusPill>
  );

  return (
    <div className="cv-section">
      <p className="cv-status" role="status" data-error={status?.error || undefined}>
        {status?.text ?? ''}
      </p>

      {stored ? (
        <Panel title={tc('currentTitle')} description={tc('currentHint')} extra={pill}>
          <dl className="cv-facts">
            <div>
              <dt>{tc('fileSize')}</dt>
              <dd>{formatBytes(stored.size)}</dd>
            </div>
            <div>
              <dt>{tc('fileUpdated')}</dt>
              <dd>{new Date(stored.updated).toLocaleString(language === 'vi' ? 'vi-VN' : 'en-GB')}</dd>
            </div>
          </dl>

          <div className="cv-switch-row">
            <button
              type="button"
              role="switch"
              aria-checked={shown}
              aria-describedby="cv-switch-hint"
              className="cv-switch"
              onClick={toggle}
              disabled={busy}
            >
              <span className="cv-switch-track" aria-hidden="true"><span className="cv-switch-knob" /></span>
              <span>{tc('toggleLabel')}</span>
            </button>
            <p id="cv-switch-hint" className="cv-hint">{shown ? tc('toggleOn') : tc('toggleOff')}</p>
          </div>

          <div className="cv-actions">
            <button type="button" className="admin-btn" onClick={openStoredPreview} disabled={busy} aria-expanded={showStored}>
              {showStored ? tc('hidePreview') : tc('previewStored')}
            </button>
            {confirmDelete ? (
              <span className="cv-confirm" role="group" aria-label={tc('removeConfirm')}>
                <span>{tc('removeConfirm')}</span>
                <button type="button" className="admin-btn cv-danger" onClick={remove} disabled={busy}>{tc('removeYes')}</button>
                <button type="button" className="admin-btn" onClick={() => setConfirmDelete(false)} disabled={busy}>{tc('removeNo')}</button>
              </span>
            ) : (
              <button type="button" className="admin-btn" onClick={() => setConfirmDelete(true)} disabled={busy}>{tc('remove')}</button>
            )}
          </div>

          {showStored && storedUrl && (
            <div className="cv-preview-box">
              <Suspense fallback={<p className="cv-preview-note">{tc('previewLoading')}</p>}>
                <PdfPreview url={storedUrl} labels={previewLabels} />
              </Suspense>
              <a className="cv-link" href={storedUrl} target="_blank" rel="noopener noreferrer">{tc('openNewTab')}</a>
            </div>
          )}
        </Panel>
      ) : (
        <EmptyState title={tc('emptyTitle')}>{tc('emptyText')}</EmptyState>
      )}

      <Panel title={stored ? tc('uploadTitleReplace') : tc('uploadTitleNew')} description={tc('uploadHint')}>
        <input
          ref={input}
          id="cv-file"
          className="cv-file-input"
          type="file"
          accept="application/pdf,.pdf"
          onChange={(e) => onPick(e.target.files?.[0])}
          disabled={busy}
        />
        <label htmlFor="cv-file" className="admin-btn cv-choose">
          {picked ? tc('chooseOther') : tc('chooseFile')}
        </label>

        {fileError && <p className="cv-error" role="alert">{fileError}</p>}

        {picked && (
          <div className="cv-picked">
            <h3 className="cv-subtitle">{tc('previewTitle')}</h3>
            <p className="cv-hint">{tc('chosen', { name: picked.name, size: formatBytes(picked.size) })}</p>
            <Suspense fallback={<p className="cv-preview-note">{tc('previewLoading')}</p>}>
              <PdfPreview bytes={picked.bytes} labels={previewLabels} />
            </Suspense>
            <p className="cv-hint">{tc('previewPrivacy')}</p>

            {progress !== null && (
              <div className="cv-progress">
                <progress max={100} value={progress} aria-label={tc('uploading', { percent: progress })} />
                <span>{tc('uploading', { percent: progress })}</span>
              </div>
            )}

            <div className="cv-actions">
              {stored && shown ? (
                <button type="button" className="admin-btn admin-btn-primary" onClick={() => upload(true)} disabled={busy}>
                  {tc('uploadReplace')}
                </button>
              ) : (
                <>
                  <button type="button" className="admin-btn admin-btn-primary" onClick={() => upload(true)} disabled={busy}>
                    {tc('uploadShow')}
                  </button>
                  <button type="button" className="admin-btn" onClick={() => upload(false)} disabled={busy}>
                    {tc('uploadHide')}
                  </button>
                </>
              )}
              <button type="button" className="admin-btn" onClick={clearPicked} disabled={busy}>{tc('cancel')}</button>
            </div>
          </div>
        )}
      </Panel>
    </div>
  );
}
