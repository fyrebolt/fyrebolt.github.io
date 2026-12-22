import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { Button } from '../ios';
import AppShell from '../ios/AppShell';
import Glyph from '../ios/Glyph';
import { useAppActive } from '../os/hooks';
import { reducedMotion } from '../os/settings';
import { drawPage } from './pdf';
import Reader from './Reader';
import './printer.css';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

const PDF_URL = '/resume.pdf';

/** The widest the sheet in the printer ever gets; see --paper-w in printer.css. */
const MAX_PAPER_CSS_WIDTH = 380;

type Status = 'loading' | 'ready' | 'error';

export default function Printer() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const paperRef = useRef<HTMLButtonElement>(null);
  const animRef = useRef<Animation | null>(null);
  const [page, setPage] = useState<pdfjsLib.PDFPageProxy | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [printed, setPrinted] = useState(false);
  const [reading, setReading] = useState(false);
  const active = useAppActive();

  /**
   * Run the "page rises out of the slot" animation from the top.
   *
   * This is a Web Animation rather than a CSS transition because it has to be
   * *replayable*: cancel() + animate() restarts it deterministically, whereas
   * re-triggering a transition depends on a reflow landing between two class
   * writes. `fill: 'both'` leaves the sheet parked at the printed position, so
   * the CSS only has to describe the tucked-away resting state.
   */
  const print = useCallback(() => {
    const paper = paperRef.current;
    if (!paper) return;
    setPrinted(false);
    animRef.current?.cancel();
    const anim = paper.animate(
      [{ transform: 'translate(-50%, 101%)' }, { transform: 'translate(-50%, 0)' }],
      {
        duration: reducedMotion() ? 1 : 1700,
        easing: 'cubic-bezier(0.3, 0.1, 0.3, 1)',
        fill: 'both',
      },
    );
    anim.onfinish = () => setPrinted(true);
    animRef.current = anim;
  }, []);

  useEffect(() => () => animRef.current?.cancel(), []);
  const whereIsThePage = useCallback(() => paperRef.current?.getBoundingClientRect(), []);
  // Put back, with the keyboard still on it.
  useEffect(() => {
    if (!reading) return;
    const paper = paperRef.current;
    return () => paper?.focus({ preventScroll: true });
  }, [reading]);

  useEffect(() => {
    let cancelled = false;
    let doc: pdfjsLib.PDFDocumentProxy | null = null;
    const canvas = canvasRef.current;
    if (!canvas) return;

    (async () => {
      try {
        doc = await pdfjsLib.getDocument(PDF_URL).promise;
        const first = await doc.getPage(1);
        // The cleanup may have already fired before `doc` existed to destroy.
        if (cancelled) return void doc.destroy();
        if (!(await drawPage(first, canvas, MAX_PAPER_CSS_WIDTH, () => cancelled))) return;
        setPage(first);
        setStatus('ready');
        print();
      } catch (e) {
        if (!cancelled) setStatus('error');
        console.error('Failed to render résumé PDF', e);
      }
    })();

    return () => {
      cancelled = true;
      doc?.destroy();
    };
  }, [print]);

  // Let the layout size the sheet from the PDF's own proportions.
  const size = page?.getViewport({ scale: 1 });
  const ratio = size ? size.height / size.width : undefined;
  const openPdf = (
    <a className="ios-btn ios-btn-ghost" href={PDF_URL} target="_blank" rel="noopener noreferrer">
      Open PDF
    </a>
  );

  return (
    <>
      <AppShell title="Printer" large={false} right={openPdf}>
        <div
          className="printer-stage"
          style={ratio ? ({ '--paper-ratio': ratio } as CSSProperties) : undefined}
        >
          <div className="printer-scene">
            {/* Clipped at the slot line so the sheet is genuinely hidden inside
                the printer until it prints. */}
            <div className="printer-paper-clip">
              <button
                ref={paperRef}
                className="printer-sheet"
                aria-label="Read my résumé"
                disabled={!printed}
                style={reading ? { visibility: 'hidden' } : undefined}
                onClick={() => setReading(true)}
              >
                <canvas ref={canvasRef} className="printer-ink" />
              </button>
            </div>

            {/* Stylised printer body — the page rises out of its slot. */}
            <div className="printer-body" aria-hidden>
              <div className="printer-slot" />
              <span className="printer-led" data-busy={(status === 'ready' && !printed) || undefined} />
            </div>
          </div>

          <p className="printer-caption" role="status">
            {status === 'error'
              ? 'Couldn’t load the résumé. Open the PDF directly instead.'
              : status === 'loading' || !printed
                ? 'Printing…'
                : 'Tap the page to read it.'}
          </p>
          <Button onClick={print} disabled={status !== 'ready'}>
            <Glyph name="rotate-cw" size={16} weight={2.4} />
            Print Again
          </Button>
        </div>
      </AppShell>

      {reading && page && (
        <Reader
          page={page}
          preview={canvasRef}
          origin={whereIsThePage}
          active={active}
          right={openPdf}
          onClose={() => setReading(false)}
        />
      )}
    </>
  );
}
