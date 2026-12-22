import { useCallback, useEffect, useRef, useState } from 'react';
import { zipSync } from 'fflate';
import AppShell from '../ios/AppShell';
import { Button, Group, Segmented } from '../ios';
import Glyph from '../ios/Glyph';
import { useFileDrop } from '../ios/useFileDrop';
import { convertToGif } from './convert';
import {
  DEFAULT_OPTIONS,
  DITHER_CHOICES,
  FPS_CHOICES,
  SOURCE,
  WIDTH_CHOICES,
  type GifOptions,
} from './options';
import { formatBytes, gifName } from './files';
import './gif.css';

type Status = 'queued' | 'converting' | 'done' | 'error';

interface Job {
  id: number;
  file: File;
  name: string;
  status: Status;
  progress: number;
  url?: string;
  size?: number;
  error?: string;
}

let nextId = 1;

/**
 * Drop anything in, get a GIF out. Every frame is decoded, re-palettised and
 * re-encoded by ffmpeg.wasm inside the tab — the files never leave the
 * machine, which is the only reason it's reasonable to accept "anything".
 */
export default function GifApp() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [options, setOptions] = useState<GifOptions>(DEFAULT_OPTIONS);
  const inputRef = useRef<HTMLInputElement>(null);

  // The converter loop runs outside React's render: it needs the newest
  // options without being restarted, and it must never run twice at once
  // (there is a single ffmpeg instance, and it is single-threaded).
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const busyRef = useRef(false);
  const queueRef = useRef<Job[]>([]);
  queueRef.current = jobs;

  const patch = useCallback((id: number, next: Partial<Job>) => {
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, ...next } : j)));
  }, []);

  const pump = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    try {
      for (;;) {
        const job = queueRef.current.find((j) => j.status === 'queued');
        if (!job) break;
        patch(job.id, { status: 'converting', progress: 0 });
        try {
          const blob = await convertToGif(job.file, optionsRef.current, job.id, {
            onProgress: (p) => patch(job.id, { progress: p }),
          });
          patch(job.id, {
            status: 'done',
            progress: 1,
            url: URL.createObjectURL(blob),
            size: blob.size,
          });
        } catch (err) {
          patch(job.id, {
            status: 'error',
            error: err instanceof Error ? err.message : String(err),
          });
        }
      }
    } finally {
      busyRef.current = false;
    }
  }, [patch]);

  const add = useCallback(
    (files: FileList | File[]) => {
      const incoming = Array.from(files);
      if (!incoming.length) return;
      const added = incoming.map<Job>((file) => ({
        id: nextId++,
        file,
        name: gifName(file.name),
        status: 'queued',
        progress: 0,
      }));
      setJobs((prev) => [...prev, ...added]);
      // `pump` reads the queue from a ref, which React has not written yet —
      // hand it the new list directly so the first file starts immediately.
      queueRef.current = [...queueRef.current, ...added];
      void pump();
    },
    [pump],
  );

  const drop = useFileDrop(add, 'Drop to Convert');

  // Object URLs outlive their component, so hand each one back when its job
  // goes away. Reading the live list from a ref keeps this to a single
  // unmount-time sweep rather than a re-run on every progress tick.
  useEffect(
    () => () => {
      for (const job of queueRef.current) if (job.url) URL.revokeObjectURL(job.url);
    },
    [],
  );

  const remove = (id: number) => {
    setJobs((prev) => {
      const job = prev.find((j) => j.id === id);
      if (job?.url) URL.revokeObjectURL(job.url);
      return prev.filter((j) => j.id !== id);
    });
  };

  const clear = () => {
    setJobs((prev) => {
      for (const job of prev) if (job.url) URL.revokeObjectURL(job.url);
      return prev.filter((j) => j.status === 'converting');
    });
  };

  /** Re-queue everything that already converted, at the current settings. */
  const redoAll = () => {
    setJobs((prev) =>
      prev.map((j) => {
        if (j.status === 'converting') return j;
        if (j.url) URL.revokeObjectURL(j.url);
        return { ...j, status: 'queued', progress: 0, url: undefined, size: undefined, error: undefined };
      }),
    );
    queueRef.current = queueRef.current.map((j) =>
      j.status === 'converting'
        ? j
        : { ...j, status: 'queued', progress: 0, url: undefined, size: undefined, error: undefined },
    );
    void pump();
  };

  const done = jobs.filter((j) => j.status === 'done' && j.url);
  const busy = jobs.some((j) => j.status === 'converting' || j.status === 'queued');

  /** More than one GIF is easier to hand over as a single zip than as N clicks. */
  const downloadAll = async () => {
    if (done.length < 2) return;
    const entries: Record<string, Uint8Array> = {};
    const used = new Set<string>();
    for (const job of done) {
      let name = job.name;
      for (let n = 2; used.has(name); n++) name = job.name.replace(/\.gif$/, `-${n}.gif`);
      used.add(name);
      entries[name] = new Uint8Array(await (await fetch(job.url!)).arrayBuffer());
    }
    // Already-compressed data; storing beats spending time deflating it.
    const zip = zipSync(entries, { level: 0 });
    save(URL.createObjectURL(new Blob([zip.slice().buffer], { type: 'application/zip' })), 'gifs.zip', true);
  };

  const choose = () => inputRef.current?.click();
  return (
    <AppShell
      title="GIF Shop"
      maxWidth={1040}
      right={jobs.length > 0 && <Button onClick={choose}>Add Files</Button>}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files) add(e.target.files);
          e.target.value = '';
        }}
      />

      <div className="gif">
        {jobs.length === 0 ? (
          <div className="ios-card gif-empty">
            <Glyph name="film" size={62} weight={1.3} />
            <h2>Drop Videos Anywhere</h2>
            <p>
              MP4, MOV, WebM, AVI, MKV, another GIF, or a still picture. They are converted right
              here in your browser; nothing is uploaded.
            </p>
            <Button variant="primary" onClick={choose}>
              Choose Files
            </Button>
          </div>
        ) : (
          <Group
            title={`${jobs.length} ${jobs.length === 1 ? 'File' : 'Files'}${busy ? ' · Working…' : ''}`}
            action={
              <span className="gif-actions">
                {done.length > 1 && (
                  <button onClick={() => void downloadAll()}>Download All</button>
                )}
                {done.length > 0 && !busy && <button onClick={redoAll}>Redo All</button>}
                <button onClick={clear}>Clear</button>
              </span>
            }
            flush
          >
            {jobs.map((job) => (
              <JobRow key={job.id} job={job} onRemove={() => remove(job.id)} />
            ))}
          </Group>
        )}

        <div>
          <Setting label="Frame Rate" note="Original keeps every frame.">
            <Segmented
              options={FPS_CHOICES.map((c) => ({ value: String(c.value), label: c.label }))}
              value={String(options.fps)}
              onChange={(v) =>
                setOptions((o) => ({ ...o, fps: v === SOURCE ? SOURCE : Number(v) }))
              }
            />
          </Setting>
          <Setting label="Width" note="Never made any wider than it was.">
            <Segmented
              options={WIDTH_CHOICES.map((c) => ({ value: String(c.value), label: c.label }))}
              value={String(options.width)}
              onChange={(v) =>
                setOptions((o) => ({ ...o, width: v === SOURCE ? SOURCE : Number(v) }))
              }
            />
          </Setting>
          <Setting
            label="Dither"
            note="How 16 million colors are fitted into 256. The palette is made for each clip."
          >
            <Segmented
              options={DITHER_CHOICES.map((c) => ({ value: c.value, label: c.label }))}
              value={options.dither}
              onChange={(v) => setOptions((o) => ({ ...o, dither: v }))}
            />
          </Setting>
          <p className="ios-group-note gif-advice">
            As it comes, this is the best a GIF can look and the largest it can get. For a smaller
            file, bring down the width or the frame rate.
          </p>
        </div>
      </div>

      {drop}
    </AppShell>
  );
}

function Setting({
  label,
  note,
  children,
}: {
  label: string;
  note: string;
  children: React.ReactNode;
}) {
  return (
    <div className="gif-setting" role="group" aria-label={label}>
      <h2>{label}</h2>
      {children}
      <p>{note}</p>
    </div>
  );
}

function JobRow({ job, onRemove }: { job: Job; onRemove: () => void }) {
  const pct = Math.round(job.progress * 100);
  return (
    <div className="ios-row gif-row">
      <div className="gif-thumb" aria-hidden>
        {job.status === 'done' && job.url ? (
          <img src={job.url} alt="" />
        ) : (
          <Glyph name={job.status === 'error' ? 'triangle-alert' : 'film'} size={24} weight={1.6} />
        )}
      </div>

      <div className="gif-what">
        {/* A row that failed never produced a GIF, so naming it one is a lie —
            show what was actually dropped. */}
        <b title={job.file.name}>{job.status === 'error' ? job.file.name : job.name}</b>
        <small data-bad={job.status === 'error' || undefined}>
          {job.status === 'queued' && 'Waiting…'}
          {job.status === 'converting' &&
            (pct < 34 ? `Reading colors… ${pct}%` : `Encoding… ${pct}%`)}
          {job.status === 'done' &&
            `${formatBytes(job.size ?? 0)}, from ${formatBytes(job.file.size)}`}
          {job.status === 'error' && job.error}
        </small>
        {job.status === 'converting' && (
          <div
            className="gif-progress"
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span style={{ width: `${pct}%` }} />
          </div>
        )}
      </div>

      {job.status === 'done' && job.url && (
        <a className="ios-btn" href={job.url} download={job.name}>
          Download
        </a>
      )}
      <button className="gif-remove" onClick={onRemove} aria-label={`Remove ${job.name}`}>
        <Glyph name="x" size={15} weight={2.6} />
      </button>
    </div>
  );
}

/** Click a link the page made, then let the URL go if we own it. */
function save(url: string, name: string, revoke = false) {
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (revoke) setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
