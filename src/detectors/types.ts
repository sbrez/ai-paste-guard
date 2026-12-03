/**
 * Every detector the extension ships. The order is also the priority used by `scan()`
 * to resolve overlapping matches: earlier entries win.
 */
export const DETECTOR_IDS = [
  'privateKey',
  'jwt',
  'anthropicApiKey',
  'openaiApiKey',
  'githubToken',
  'awsAccessKey',
  'iban',
  'creditCard',
  'codiceFiscale',
  'partitaIva',
  'email',
  'phone',
] as const;

export type DetectorId = (typeof DETECTOR_IDS)[number];

export interface Match {
  readonly detectorId: DetectorId;
  /** Index of the first character in the original text. */
  readonly start: number;
  /** Index after the last character (exclusive). */
  readonly end: number;
  readonly value: string;
}

export interface Detector {
  readonly id: DetectorId;
  /** i18n message name (see `public/_locales`); detectors stay free of browser APIs. */
  readonly label: `detector_${DetectorId}`;
  find(text: string): Match[];
}
