// ===== Settings for a caption: font-boil or typewriter, plus word attachments =====

import { useState } from 'react';
import {
  Action,
  Actions,
  Choice,
  ColorField,
  Field,
  Note,
  NumberField,
  Picker,
  Section,
  Slider,
  Toggle,
} from '../ui';
import { round2 } from '../constants';
import { ALL_FONTS, FONT_POOLS, poolById } from '../../captions/fonts';
import { captionWords, staticWindowOf } from '../../captions/types';
import type {
  Attachment,
  AttachmentType,
  BoilMode,
  Caption,
  CaptionEl,
  DeleteStyle,
  Legibility,
  TextAlign,
  TypewriterCaption,
} from '../../captions/types';
import type { CaptionLayer } from '../types';

const ATTACH_MIN = 0.2;

const BOIL: { key: BoilMode; label: string }[] = [
  { key: 'off', label: 'Off' },
  { key: 'intro', label: 'Intro' },
  { key: 'continuous', label: 'Always' },
];
const DELETE_STYLES: { key: DeleteStyle; label: string }[] = [
  { key: 'char', label: 'Backspace' },
  { key: 'selectAll', label: 'Select all' },
];
const LEGIBILITY: { key: Legibility; label: string }[] = [
  { key: 'outline', label: 'Outline' },
  { key: 'shadow', label: 'Shadow' },
  { key: 'none', label: 'None' },
];
const ALIGN: { key: TextAlign; label: string }[] = [
  { key: 'left', label: 'Left' },
  { key: 'center', label: 'Center' },
  { key: 'right', label: 'Right' },
];
/** Turned on its side, the same three run from top to bottom. */
const ALIGN_VERTICAL: { key: TextAlign; label: string }[] = [
  { key: 'left', label: 'Top' },
  { key: 'center', label: 'Middle' },
  { key: 'right', label: 'Bottom' },
];

type CaptionPatch = Partial<Caption> | Partial<TypewriterCaption>;

interface Props {
  layer: CaptionLayer;
  duration: number;
  selectedAttachmentId: string | null;
  onEdit: (patch: CaptionPatch) => void;
  onAddAttachment: (type: AttachmentType) => void;
  onSelectAttachment: (attId: string) => void;
  onEditAttachment: (attId: string, patch: Partial<Attachment>) => void;
  onRemoveAttachment: (attId: string) => void;
}

export default function CaptionPanel({
  layer,
  duration,
  selectedAttachmentId,
  onEdit,
  onAddAttachment,
  onSelectAttachment,
  onEditAttachment,
  onRemoveAttachment,
}: Props) {
  const el = layer.el;
  const staticWin = staticWindowOf(el);
  const selectedAttachment = el.attachments.find((a) => a.id === selectedAttachmentId) ?? null;
  const longest = Math.max(0.2, duration || 60);

  return (
    <>
      <Section>
        <textarea
          className="ios-input"
          rows={3}
          value={el.text}
          aria-label="Text"
          onChange={(e) => onEdit({ text: e.target.value })}
        />
        <Slider
          label="Size"
          shown={`${el.sizeScale.toFixed(1)}×`}
          min={0.5}
          max={2.5}
          step={0.1}
          value={el.sizeScale}
          onChange={(v) => onEdit({ sizeScale: v })}
        />
        <ColorField label="Color" value={el.color} onChange={(v) => onEdit({ color: v })} />
        <Choice
          label="Alignment"
          value={el.align}
          options={el.vertical ? ALIGN_VERTICAL : ALIGN}
          onChange={(v) => onEdit({ align: v })}
        />
        <Choice
          label="Stand out with"
          value={el.legibility}
          options={LEGIBILITY}
          onChange={(v) => onEdit({ legibility: v })}
        />
        <Toggle
          label="Vertical"
          hint="Top to bottom, in columns from the right"
          checked={!!el.vertical}
          onChange={(v) => onEdit({ vertical: v })}
        />
      </Section>

      {el.kind === 'boil' ? (
        <Section title="Font">
          <Choice
            label="Font boil"
            value={el.boil}
            options={BOIL}
            onChange={(v) => onEdit({ boil: v })}
          />
          <Picker
            label="Font set"
            value={el.pool}
            options={FONT_POOLS.map((p) => ({ key: p.id, label: p.label }))}
            // Keep the settle index in range for the new pool.
            onChange={(pool) =>
              onEdit({
                pool,
                settleFontIndex: Math.min(el.settleFontIndex, poolById(pool).fonts.length - 1),
              })
            }
          />
          <Picker
            label="Settles on"
            value={Math.min(el.settleFontIndex, poolById(el.pool).fonts.length - 1)}
            options={poolById(el.pool).fonts.map((f, i) => ({ key: i, label: f.label }))}
            onChange={(v) => onEdit({ settleFontIndex: v })}
          />
          <Toggle
            label="Even sizing"
            hint="Every font at the same height"
            checked={el.normalize}
            onChange={(v) => onEdit({ normalize: v })}
          />
          <Toggle
            label="Riffle sound"
            hint="Needs Sound Effects on, under Project"
            checked={el.sfx !== false}
            onChange={(v) => onEdit({ sfx: v })}
          />
        </Section>
      ) : (
        <Section title="Typing">
          <Picker
            label="Font"
            value={el.fontKey}
            options={ALL_FONTS.map((f) => ({ key: f.key, label: `${f.label} · ${f.poolLabel}` }))}
            onChange={(v) => onEdit({ fontKey: v })}
          />
          <NumberField
            label="Typing"
            min={0.2}
            max={longest}
            step={0.1}
            value={round2(el.typingDur)}
            onChange={(v) => onEdit({ typingDur: v })}
          />
          <NumberField
            label="Hold"
            min={0.2}
            max={longest}
            step={0.1}
            value={round2(el.holdDur)}
            onChange={(v) => onEdit({ holdDur: v })}
          />
          <Toggle
            label="Delete it again"
            hint={el.deleteEnabled ? undefined : 'Off, it cuts when the hold ends'}
            checked={el.deleteEnabled}
            onChange={(v) => onEdit({ deleteEnabled: v })}
          />
          {el.deleteEnabled && (
            <>
              <Choice
                value={el.deleteStyle}
                options={DELETE_STYLES}
                onChange={(v) => onEdit({ deleteStyle: v })}
              />
              <NumberField
                label="Deleting"
                min={0.2}
                max={longest}
                step={0.1}
                value={round2(el.deleteDur)}
                onChange={(v) => onEdit({ deleteDur: v })}
              />
            </>
          )}
          <Toggle
            label="Key clicks"
            hint="Needs Sound Effects on, under Project"
            checked={el.sfx !== false}
            onChange={(v) => onEdit({ sfx: v })}
          />
        </Section>
      )}

      {el.kind === 'boil' && (
        <Section title="Timing">
          <NumberField
            label="On screen for"
            min={0.2}
            max={longest}
            step={0.1}
            value={round2(el.end - el.start)}
            onChange={(v) => onEdit({ end: el.start + v })}
          />
        </Section>
      )}

      <AttachmentsSection
        cap={el}
        staticWin={staticWin}
        selected={selectedAttachment}
        onAdd={onAddAttachment}
        onSelect={onSelectAttachment}
        onUpdate={onEditAttachment}
        onRemove={onRemoveAttachment}
      />
    </>
  );
}

// ---- word attachments ----

function AttachmentsSection({
  cap,
  staticWin,
  selected,
  onAdd,
  onSelect,
  onUpdate,
  onRemove,
}: {
  cap: CaptionEl;
  staticWin: { start: number; end: number } | null;
  selected: Attachment | null;
  onAdd: (type: AttachmentType) => void;
  onSelect: (attId: string) => void;
  onUpdate: (attId: string, patch: Partial<Attachment>) => void;
  onRemove: (attId: string) => void;
}) {
  const words = captionWords(cap.text);
  const swLen = staticWin ? staticWin.end - staticWin.start : 0;

  if (!staticWin) {
    return (
      <Section title="Marked words">
        <Note>
          {cap.kind === 'boil'
            ? 'Words can be underlined or highlighted while they stand still. Set Font boil to Off or Intro first.'
            : 'Words can be underlined or highlighted while they stand still. Give this a hold first.'}
        </Note>
      </Section>
    );
  }

  return (
    <Section title="Marked words">
      <Actions>
        <Action glyph="underline" onClick={() => onAdd('underline')}>
          Underline
        </Action>
        <Action glyph="highlighter" onClick={() => onAdd('highlight')}>
          Highlight
        </Action>
      </Actions>
      {cap.attachments.length > 0 && (
        <div className="cam-list">
          {cap.attachments.map((a) => {
            const lo = Math.min(a.wordStart, a.wordEnd);
            const hi = Math.max(a.wordStart, a.wordEnd);
            return (
              <button
                key={a.id}
                aria-pressed={selected?.id === a.id}
                onClick={() => onSelect(a.id)}
              >
                <i className="cam-swatch" style={{ background: a.color }} />
                <span>{words.slice(lo, hi + 1).join(' ') || 'No words'}</span>
                <small>{a.type === 'underline' ? 'Underline' : 'Highlight'}</small>
              </button>
            );
          })}
        </div>
      )}
      {selected && (
        <AttachmentEditor
          key={selected.id}
          att={selected}
          words={words}
          swLen={swLen}
          onUpdate={onUpdate}
          onRemove={onRemove}
        />
      )}
    </Section>
  );
}

function AttachmentEditor({
  att,
  words,
  swLen,
  onUpdate,
  onRemove,
}: {
  att: Attachment;
  words: string[];
  swLen: number;
  onUpdate: (attId: string, patch: Partial<Attachment>) => void;
  onRemove: (attId: string) => void;
}) {
  const lo = Math.min(att.wordStart, att.wordEnd);
  const hi = Math.max(att.wordStart, att.wordEnd);
  const patch = (p: Partial<Attachment>) => onUpdate(att.id, p);
  const holdPct = Math.max(0, Math.round((1 - att.inFrac - att.outFrac) * 100));

  const [anchor, setAnchor] = useState(lo);
  const clickWord = (i: number, shift: boolean) => {
    if (shift) patch({ wordStart: Math.min(anchor, i), wordEnd: Math.max(anchor, i) });
    else {
      setAnchor(i);
      patch({ wordStart: i, wordEnd: i });
    }
  };

  const maxStart = Math.max(0, swLen - ATTACH_MIN);
  const maxDur = Math.max(ATTACH_MIN, swLen - att.startInStatic);

  return (
    <>
      <Field label="Words" shown={words.length > 1 ? 'Shift-click for a range' : undefined}>
        {words.length === 0 ? (
          <Note>Give the caption some text first.</Note>
        ) : (
          <div className="cam-words">
            {words.map((w, i) => (
              <button
                key={i}
                aria-pressed={i >= lo && i <= hi}
                onClick={(e) => clickWord(i, e.shiftKey)}
              >
                {w}
              </button>
            ))}
          </div>
        )}
      </Field>
      <ColorField label="Color" value={att.color} onChange={(v) => patch({ color: v })} />
      {att.type === 'highlight' && (
        <Slider
          label="Opacity"
          shown={`${Math.round(att.opacity * 100)}%`}
          min={0.05}
          max={1}
          step={0.05}
          value={att.opacity}
          onChange={(v) => patch({ opacity: v })}
        />
      )}
      <NumberField
        label="Starts after"
        min={0}
        max={round2(maxStart)}
        step={0.05}
        value={round2(att.startInStatic)}
        onChange={(v) =>
          patch({
            startInStatic: v,
            duration: Math.min(att.duration, Math.max(ATTACH_MIN, swLen - v)),
          })
        }
      />
      <NumberField
        label="Lasts"
        min={ATTACH_MIN}
        max={round2(maxDur)}
        step={0.05}
        value={round2(att.duration)}
        onChange={(v) => patch({ duration: v })}
      />
      <Slider
        label="Sweep in"
        shown={`${Math.round(att.inFrac * 100)}%`}
        min={0}
        max={0.9}
        step={0.05}
        value={att.inFrac}
        onChange={(v) => patch({ inFrac: Math.min(v, 1 - att.outFrac) })}
      />
      <Slider
        label="Sweep out"
        shown={`${Math.round(att.outFrac * 100)}%`}
        min={0}
        max={0.9}
        step={0.05}
        value={att.outFrac}
        hint={`Holds for the ${holdPct}% in between.`}
        onChange={(v) => patch({ outFrac: Math.min(v, 1 - att.inFrac) })}
      />
      <Action danger onClick={() => onRemove(att.id)}>
        Remove {att.type === 'underline' ? 'Underline' : 'Highlight'}
      </Action>
    </>
  );
}
