import { codiceFiscale } from './codiceFiscale';
import { creditCard } from './creditCard';
import { email } from './email';
import { iban } from './iban';
import { partitaIva } from './partitaIva';
import { phone } from './phone';
import { secretDetectors } from './secrets';
import { DETECTOR_IDS, type Detector, type DetectorId, type Match } from './types';

export type { Detector, DetectorId, Match } from './types';
export { DETECTOR_IDS } from './types';

const BY_ID = new Map<DetectorId, Detector>(
  [...secretDetectors, iban, creditCard, codiceFiscale, partitaIva, email, phone].map((d) => [
    d.id,
    d,
  ]),
);

/** All detectors, in priority order (most specific first). */
export const DETECTORS: readonly Detector[] = DETECTOR_IDS.map((id) => {
  const detector = BY_ID.get(id);
  if (!detector) throw new Error(`Detector "${id}" is not registered`);
  return detector;
});

const PRIORITY = new Map<DetectorId, number>(DETECTOR_IDS.map((id, index) => [id, index]));

export interface ScanOptions {
  /** Detectors to run; all of them when omitted. */
  readonly enabled?: ReadonlySet<DetectorId>;
}

const overlaps = (a: Match, b: Match): boolean => a.start < b.end && b.start < a.end;

/**
 * Runs the enabled detectors and returns non-overlapping matches sorted by position.
 *
 * Overlaps are resolved greedily: the most specific detector wins (a private key block
 * beats the tokens inside it, a card beats a phone-shaped fragment of it), then the
 * longer match. Detectors are pure and synchronous, so this is safe to call on every
 * keystroke (debounced by the caller).
 */
export function scan(text: string, options: ScanOptions = {}): Match[] {
  if (text.length === 0) return [];
  const { enabled } = options;
  const candidates = DETECTORS.filter((d) => !enabled || enabled.has(d.id)).flatMap((d) =>
    d.find(text),
  );

  candidates.sort(
    (a, b) =>
      (PRIORITY.get(a.detectorId) ?? 0) - (PRIORITY.get(b.detectorId) ?? 0) ||
      b.end - b.start - (a.end - a.start) ||
      a.start - b.start,
  );

  const accepted: Match[] = [];
  for (const candidate of candidates) {
    if (!accepted.some((m) => overlaps(m, candidate))) accepted.push(candidate);
  }
  return accepted.sort((a, b) => a.start - b.start);
}
