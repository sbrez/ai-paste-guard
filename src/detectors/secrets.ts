import type { Detector, DetectorId } from './types';
import { findMatches } from './utils';

// Token formats follow the vendors' documentation and the open-source rule sets of
// gitleaks (https://github.com/gitleaks/gitleaks/tree/master/cmd/generate/config/rules),
// which are widely used in secret scanning.

/** Not preceded / followed by a character that can appear inside a token. */
const TOKEN_BEFORE = '(?<![A-Za-z0-9_-])';
const TOKEN_AFTER = '(?![A-Za-z0-9_-])';

function regexDetector(
  id: DetectorId,
  source: string,
  validate?: (value: string) => boolean,
): Detector {
  const pattern = new RegExp(`${TOKEN_BEFORE}(?:${source})${TOKEN_AFTER}`, 'g');
  return {
    id,
    label: `detector_${id}`,
    find: (text) => findMatches(text, pattern, id, validate),
  };
}

/** AWS access key IDs: 4-letter type prefix + 16 base32 characters. */
export const awsAccessKey = regexDetector('awsAccessKey', '(?:AKIA|ASIA|ABIA|ACCA)[A-Z2-7]{16}');

/** GitHub classic (ghp_, gho_, ghu_, ghs_, ghr_) and fine-grained (github_pat_) tokens. */
export const githubToken = regexDetector(
  'githubToken',
  'gh[pousr]_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9]{22}_[A-Za-z0-9]{59}',
);

/** Anthropic keys: sk-ant-<type><version>-<body>, e.g. sk-ant-api03-…. */
export const anthropicApiKey = regexDetector(
  'anthropicApiKey',
  'sk-ant-[a-z]+\\d{2}-[A-Za-z0-9_-]{32,}',
);

/**
 * OpenAI keys: typed keys (sk-proj-, sk-svcacct-, sk-admin-) or legacy keys, which embed
 * "T3BlbkFJ" ("OpenAI" in base64). A bare "sk-" prefix alone is too generic to flag.
 */
export const openaiApiKey = regexDetector(
  'openaiApiKey',
  'sk-(?:proj|svcacct|admin)-[A-Za-z0-9_-]{40,}|sk-[A-Za-z0-9]{20}T3BlbkFJ[A-Za-z0-9]{20}',
);

function decodeBase64UrlJson(segment: string): unknown {
  try {
    const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return undefined;
  }
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** RFC 7519: the header must be a JSON object with an "alg" member; the payload a JSON object. */
function isValidJwt(value: string): boolean {
  const [header = '', payload = ''] = value.split('.');
  const decodedHeader = decodeBase64UrlJson(header);
  return (
    isObject(decodedHeader) &&
    typeof decodedHeader.alg === 'string' &&
    isObject(decodeBase64UrlJson(payload))
  );
}

/** JSON Web Tokens (JWS compact form). Header and payload start with "eyJ" ('{"'). */
export const jwt = regexDetector(
  'jwt',
  'eyJ[A-Za-z0-9_-]+\\.eyJ[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]*',
  isValidJwt,
);

/**
 * PEM / OpenSSH / PGP private key blocks (RFC 7468). A block pasted without its END line
 * is still flagged, up to the last line made only of base64 characters, because the key
 * material is exposed anyway.
 */
export const privateKey: Detector = {
  id: 'privateKey',
  label: 'detector_privateKey',
  find: (text) =>
    findMatches(
      text,
      /-----BEGIN (?<label>(?:[A-Z0-9]+ )*PRIVATE KEY(?: BLOCK)?)-----(?:[\s\S]*?-----END \k<label>-----|(?:\r?\n[A-Za-z0-9+/=]+(?=\r?\n|$))*)/g,
      'privateKey',
    ),
};

/** In priority order (see DETECTOR_IDS). */
export const secretDetectors: readonly Detector[] = [
  privateKey,
  jwt,
  anthropicApiKey,
  openaiApiKey,
  githubToken,
  awsAccessKey,
];
