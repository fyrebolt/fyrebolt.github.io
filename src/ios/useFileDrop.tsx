import { useEffect, useRef, useState } from 'react';
import { useAppActive } from '../os/hooks';
import Glyph from './Glyph';

/**
 * Lets files be dropped anywhere on the app in front. Aiming for a box is the
 * part of drag and drop people get wrong, so there isn't one: put `veil` at the
 * end of the page and it covers the lot while something is being held over it.
 */
export function useFileDrop(onFiles: (files: File[]) => void, what: string) {
  const active = useAppActive();
  const [over, setOver] = useState(false);
  const handler = useRef(onFiles);
  useEffect(() => {
    handler.current = onFiles;
  });

  useEffect(() => {
    if (!active) return;
    // Entering a child counts as leaving its parent, so count both.
    let depth = 0;
    const has = (e: DragEvent) => e.dataTransfer?.types.includes('Files');
    const onOver = (e: DragEvent) => {
      if (!has(e)) return;
      e.preventDefault();
      e.dataTransfer!.dropEffect = 'copy';
    };
    const onEnter = (e: DragEvent) => {
      if (!has(e)) return;
      depth++;
      setOver(true);
    };
    const onLeave = () => {
      depth = Math.max(0, depth - 1);
      if (!depth) setOver(false);
    };
    const onDrop = (e: DragEvent) => {
      if (!has(e)) return;
      e.preventDefault();
      depth = 0;
      setOver(false);
      const files = Array.from(e.dataTransfer!.files);
      if (files.length) handler.current(files);
    };
    window.addEventListener('dragover', onOver);
    window.addEventListener('dragenter', onEnter);
    window.addEventListener('dragleave', onLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragover', onOver);
      window.removeEventListener('dragenter', onEnter);
      window.removeEventListener('dragleave', onLeave);
      window.removeEventListener('drop', onDrop);
      setOver(false);
    };
  }, [active]);

  const veil = over && (
    <div className="ios-drop">
      <Glyph name="download" size={44} weight={1.6} />
      {what}
    </div>
  );
  return veil;
}
