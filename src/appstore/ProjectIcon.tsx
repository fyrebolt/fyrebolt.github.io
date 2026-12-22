import Glyph, { type GlyphName } from '../ios/Glyph';
import { GLYPHS } from '../ios/glyphs';
import type { Project } from './projects';
import './project-icon.css';

/** A project's icon, in the shape of an app's. Sized by whatever it is in. */
export default function ProjectIcon({ project }: { project: Project }) {
  return (
    <span className="art project-icon" style={{ background: project.gradient }}>
      <span>
        <ProjectGlyph glyph={project.glyph} />
      </span>
    </span>
  );
}

/** One of our own line icons if there is one by that name, otherwise whatever was typed. */
export function ProjectGlyph({ glyph, weight = 1.8 }: { glyph: string; weight?: number }) {
  if (glyph in GLYPHS) return <Glyph name={glyph as GlyphName} size="1em" weight={weight} />;
  return <span aria-hidden>{glyph}</span>;
}
