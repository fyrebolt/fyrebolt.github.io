/**
 * One or two letters to stand in for a face. Handles start with dots and
 * underscores, and display names with hearts and little wings, so anything that
 * isn't a letter or a number is skipped until something is.
 */
export function initials(name: string): string {
  const words = name
    .replace(/^@|^name:/, '')
    .split(/[^\p{L}\p{N}\p{M}'’]+/u)
    .filter(Boolean);
  // A lone letter from a script the rest of the name isn't in is decoration too:
  // that is a Georgian "ა" in "꒰ა Clara ໒꒱", playing a wing.
  const at = Math.max(0, words.findIndex((w) => [...w].length > 1 || PLAIN.test(w)));
  if (!words[at]) return '';
  const first = [...words[at]][0];
  // Two characters of a name written without spaces are the name, not initials.
  const second = /^\p{Script=Latin}/u.test(first) ? [...(words[at + 1] ?? '')][0] : undefined;
  return (first + (second && /^\p{Script=Latin}/u.test(second) ? second : '')).toUpperCase();
}

const PLAIN = /^[\p{Script=Latin}\p{Script=Han}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}0-9]/u;

/** 1st, 2nd, 3rd, 11th, 1,022nd. */
export function ordinal(n: number): string {
  const tens = n % 100;
  const end = tens > 10 && tens < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
  return `${n.toLocaleString()}${end}`;
}
