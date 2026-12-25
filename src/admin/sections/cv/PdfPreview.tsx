import { useMemo, useState } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';

// Same local worker file the homepage CV viewer uses (public/pdf.worker.min.mjs)
pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

/** First page of a PDF, from bytes already in memory or from an address. Loaded lazily by the CV section. */
export default function PdfPreview({
  bytes,
  url,
  labels,
}: {
  bytes?: Uint8Array;
  url?: string;
  labels: { loading: string; failed: string; pages: (n: number) => string };
}) {
  const [pages, setPages] = useState(0);
  const [failed, setFailed] = useState(false);
  // pdf.js takes ownership of the buffer it is given, so hand it a copy
  const file = useMemo(() => (bytes ? { data: bytes.slice() } : url), [bytes, url]);

  if (failed) return <p className="cv-preview-note" role="alert">{labels.failed}</p>;
  return (
    <div className="cv-preview">
      <Document
        file={file}
        loading={<p className="cv-preview-note">{labels.loading}</p>}
        error={null}
        onLoadSuccess={(pdf) => setPages(pdf.numPages)}
        onLoadError={() => setFailed(true)}
        onSourceError={() => setFailed(true)}
      >
        <Page pageNumber={1} width={420} renderAnnotationLayer={false} />
      </Document>
      {pages > 0 && <p className="cv-preview-note">{labels.pages(pages)}</p>}
    </div>
  );
}
