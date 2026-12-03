import type { Detector } from './types';
import { findMatches } from './utils';

// Pragmatic subset of RFC 5322 addr-spec: what people actually type, not every legal form
// (no quoted local parts or IP-literal domains). Domain labels follow RFC 1035.
const LOCAL = '[A-Za-z0-9._%+-]+';
const LABEL = '[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?';
const PATTERN = new RegExp(
  `(?<![A-Za-z0-9._%+-])${LOCAL}@(?:${LABEL}\\.)+[A-Za-z]{2,63}(?![A-Za-z0-9-])`,
  'g',
);

const MAX_LOCAL_LENGTH = 64;
const MAX_DOMAIN_LENGTH = 253;

function isValid(value: string): boolean {
  const at = value.lastIndexOf('@');
  const local = value.slice(0, at);
  const domain = value.slice(at + 1);
  return (
    local.length <= MAX_LOCAL_LENGTH &&
    domain.length <= MAX_DOMAIN_LENGTH &&
    !local.startsWith('.') &&
    !local.endsWith('.') &&
    !local.includes('..')
  );
}

export const email: Detector = {
  id: 'email',
  label: 'detector_email',
  find: (text) => findMatches(text, PATTERN, 'email', isValid),
};
