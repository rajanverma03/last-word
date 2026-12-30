// Breaks a long command into lines, only between words, so the letters never
// have to shrink. See docs/phase-03/08-technical-risks-and-decisions.md.

/** Commands up to this long stay on one line. */
export const ONE_LINE = 14;
/** Longest line of a broken command, not counting the space that ends it. */
export const LINE = 13;

export interface Line {
  /** Position of the first character in the whole command. */
  start: number;
  /** Includes the space that ends the line, because the player types it. */
  text: string;
}

export function wrapCommand(command: string): Line[] {
  const chars = Array.from(command), lines: Line[] = [];
  if (chars.length <= ONE_LINE) return [{ start: 0, text: command }];
  let start = 0;
  while (start < chars.length) {
    let end = chars.length;
    if (end - start > LINE) {
      const space = chars.lastIndexOf(' ', start + LINE);
      end = space > start ? space + 1 : start + LINE; // a word longer than a line has to be cut
    }
    lines.push({ start, text: chars.slice(start, end).join('') });
    start = end;
  }
  return lines;
}

/** The line that holds a position. At the very end that is the last line. */
export function lineAt(lines: readonly Line[], index: number): number {
  let at = 0;
  for (let i = 0; i < lines.length; i++) if (lines[i]!.start <= index) at = i;
  return at;
}
