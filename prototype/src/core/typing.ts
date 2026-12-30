// Checks typed characters against one phrase. Knows nothing about time.

const PLAIN: Record<string, string> = { '\u2018': "'", '\u2019': "'", '\u201c': '"', '\u201d': '"', '\u2013': '-', '\u2014': '-', '\u00a0': ' ' };

export function normalise(text: string, exactCase = false): string {
  const plain = text.normalize('NFC').replace(/[\u2018\u2019\u201c\u201d\u2013\u2014\u00a0]/g, (c) => PLAIN[c] ?? c);
  return exactCase ? plain : plain.toLowerCase();
}

export class PhraseChecker {
  readonly length: number;
  index = 0;
  private readonly expected: string[];
  private readonly exactCase: boolean;

  constructor(phrase: string, exactCase = false) {
    this.exactCase = exactCase;
    this.expected = Array.from(normalise(phrase, exactCase));
    this.length = this.expected.length;
  }

  get complete(): boolean {
    return this.index >= this.length;
  }

  /** A right character moves on by one. A wrong one changes nothing. */
  type(char: string): boolean {
    if (this.complete || normalise(char, this.exactCase) !== this.expected[this.index]) return false;
    this.index++;
    return true;
  }

  reset(): void {
    this.index = 0;
  }
}
