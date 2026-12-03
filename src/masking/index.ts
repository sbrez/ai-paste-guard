import type { DetectorId, Match } from '../detectors';

/** Placeholder stem per detector, e.g. `[IBAN_1]`. Readable by the AI, meaningless to anyone else. */
export const PLACEHOLDER_LABELS: Readonly<Record<DetectorId, string>> = {
  privateKey: 'PRIVATE_KEY',
  jwt: 'JWT',
  anthropicApiKey: 'ANTHROPIC_KEY',
  openaiApiKey: 'OPENAI_KEY',
  githubToken: 'GITHUB_TOKEN',
  awsAccessKey: 'AWS_KEY',
  iban: 'IBAN',
  creditCard: 'CREDIT_CARD',
  codiceFiscale: 'CODICE_FISCALE',
  partitaIva: 'PARTITA_IVA',
  email: 'EMAIL',
  phone: 'PHONE',
};

/** Placeholder -> original value. Lives only in memory (CLAUDE.md, principle 3). */
export type MaskMapping = ReadonlyMap<string, string>;

export interface MaskResult {
  readonly text: string;
  readonly mapping: MaskMapping;
}

const PLACEHOLDER = /^\[([A-Z_]+)_(\d+)\]$/;

function assertValidMatches(text: string, sorted: readonly Match[]): void {
  sorted.forEach((m, i) => {
    if (m.start < 0 || m.end > text.length || m.start >= m.end) {
      throw new RangeError(`Match ${m.detectorId} [${m.start}, ${m.end}) is out of bounds`);
    }
    if (text.slice(m.start, m.end) !== m.value) {
      throw new Error(`Match ${m.detectorId} at ${m.start} does not match the text`);
    }
    const previous = sorted[i - 1];
    if (previous && m.start < previous.end) {
      throw new Error(`Matches at ${previous.start} and ${m.start} overlap`);
    }
  });
}

/** Highest number already used for each placeholder stem in `mapping`. */
function lastNumbers(mapping: MaskMapping): Map<string, number> {
  const numbers = new Map<string, number>();
  for (const placeholder of mapping.keys()) {
    const [, stem, n] = PLACEHOLDER.exec(placeholder) ?? [];
    if (stem && n) numbers.set(stem, Math.max(numbers.get(stem) ?? 0, Number(n)));
  }
  return numbers;
}

/**
 * Replaces every match with a placeholder such as `[IBAN_1]`.
 *
 * Numbering is per data type; the same value always gets the same placeholder. Passing
 * the mapping of an earlier call continues its numbering, so masking the same prompt in
 * several steps never gives two different values the same placeholder.
 *
 * @throws if a match does not describe `text` (out of bounds, wrong value, overlapping).
 */
export function mask(
  text: string,
  matches: readonly Match[],
  previous: MaskMapping = new Map(),
): MaskResult {
  const sorted = [...matches].sort((a, b) => a.start - b.start);
  assertValidMatches(text, sorted);

  const mapping = new Map(previous);
  const placeholderByValue = new Map(
    [...previous].map(([placeholder, value]) => [value, placeholder]),
  );
  const counters = lastNumbers(previous);

  const placeholderFor = (match: Match): string => {
    const existing = placeholderByValue.get(match.value);
    if (existing) return existing;
    const stem = PLACEHOLDER_LABELS[match.detectorId];
    const n = (counters.get(stem) ?? 0) + 1;
    counters.set(stem, n);
    const placeholder = `[${stem}_${n}]`;
    mapping.set(placeholder, match.value);
    placeholderByValue.set(match.value, placeholder);
    return placeholder;
  };

  let output = '';
  let cursor = 0;
  for (const match of sorted) {
    output += text.slice(cursor, match.start) + placeholderFor(match);
    cursor = match.end;
  }
  output += text.slice(cursor);

  return { text: output, mapping };
}
