import { describe, expect, it } from 'vitest';
import {
  anthropicApiKey,
  awsAccessKey,
  githubToken,
  jwt,
  openaiApiKey,
  privateKey,
  secretDetectors,
} from '../../src/detectors/secrets';
import type { Detector } from '../../src/detectors/types';
import { base64UrlJson, fakeToken, filler } from '../helpers/synthetic';

// Every token is assembled at runtime from obviously fake parts (see `fakeToken`), so no
// key-shaped literal is committed and secret scanners are not triggered.
const ALNUM = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ0123456789';
const B64URL = `${ALNUM}-_`;
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

const AWS_EXAMPLE = fakeToken('AKIA', 'IOSFODNN7EXAMPLE'); // AWS documentation example
const AWS_TEMP = fakeToken('ASIA', filler(16, BASE32));

const GITHUB_CLASSIC = fakeToken('ghp', '_', filler(36, ALNUM));
const GITHUB_FINE_GRAINED = fakeToken('github', '_pat_', filler(22, ALNUM), '_', filler(59, ALNUM));

const ANTHROPIC = fakeToken('sk-', 'ant-', 'api03-', filler(93, B64URL), 'AA');
const OPENAI_PROJECT = fakeToken('sk-', 'proj-', filler(120, B64URL));
const OPENAI_LEGACY = fakeToken('sk-', filler(20, ALNUM), 'T3Blbk', 'FJ', filler(20, ALNUM));

const JWT_HEADER = base64UrlJson({ alg: 'HS256', typ: 'JWT' });
const JWT_PAYLOAD = base64UrlJson({ sub: 'synthetic-user', iat: 0 });
const JWT = `${JWT_HEADER}.${JWT_PAYLOAD}.${filler(43, B64URL)}`;

const pem = (label: string, body = 'TUlJRkFLRUZBS0VGQUtF\nRkFLRUZBS0VGQUtFRkFL') =>
  `${fakeToken('-----BEGIN ', label, '-----')}\n${body}\n${fakeToken('-----END ', label, '-----')}`;

const findIn = (detector: Detector, text: string) => detector.find(text);
const valuesIn = (detector: Detector, text: string) => findIn(detector, text).map((m) => m.value);

function expectWholeMatch(detector: Detector, value: string): void {
  expect(findIn(detector, value)).toEqual([
    { detectorId: detector.id, start: 0, end: value.length, value },
  ]);
}

describe('secret detectors', () => {
  it('exposes every secret detector with a matching label key', () => {
    expect(secretDetectors.map((d) => d.id)).toEqual([
      'privateKey',
      'jwt',
      'anthropicApiKey',
      'openaiApiKey',
      'githubToken',
      'awsAccessKey',
    ]);
    for (const d of secretDetectors) expect(d.label).toBe(`detector_${d.id}`);
  });
});

describe('awsAccessKey', () => {
  it('detects long-term and temporary access key IDs', () => {
    expectWholeMatch(awsAccessKey, AWS_EXAMPLE);
    expectWholeMatch(awsAccessKey, AWS_TEMP);
  });

  it('finds the key inside a config snippet', () => {
    const text = `aws_access_key_id = ${AWS_EXAMPLE}\nregion = eu-south-1`;
    expect(valuesIn(awsAccessKey, text)).toEqual([AWS_EXAMPLE]);
  });

  it('rejects wrong length, lowercase, non-base32 characters and glued text', () => {
    expect(findIn(awsAccessKey, AWS_EXAMPLE.slice(0, -1))).toEqual([]);
    expect(findIn(awsAccessKey, AWS_EXAMPLE.toLowerCase())).toEqual([]);
    expect(findIn(awsAccessKey, fakeToken('AKIA', '0189', filler(12, BASE32)))).toEqual([]);
    expect(findIn(awsAccessKey, `X${AWS_EXAMPLE}`)).toEqual([]);
  });
});

describe('githubToken', () => {
  it.each(['ghp', 'gho', 'ghu', 'ghs', 'ghr'])('detects %s_ tokens', (prefix) => {
    expectWholeMatch(githubToken, fakeToken(prefix, '_', filler(36, ALNUM)));
  });

  it('detects fine-grained personal access tokens', () => {
    expectWholeMatch(githubToken, GITHUB_FINE_GRAINED);
  });

  it('rejects wrong prefixes and lengths', () => {
    expect(findIn(githubToken, fakeToken('ghx', '_', filler(36, ALNUM)))).toEqual([]);
    expect(findIn(githubToken, GITHUB_CLASSIC.slice(0, -1))).toEqual([]);
    expect(findIn(githubToken, `${GITHUB_CLASSIC}x`)).toEqual([]);
  });
});

describe('anthropicApiKey', () => {
  it('detects keys', () => {
    expectWholeMatch(anthropicApiKey, ANTHROPIC);
    expect(valuesIn(anthropicApiKey, `ANTHROPIC_API_KEY="${ANTHROPIC}"`)).toEqual([ANTHROPIC]);
  });

  it('rejects keys with a too short body', () => {
    expect(findIn(anthropicApiKey, fakeToken('sk-', 'ant-', 'api03-', 'short'))).toEqual([]);
  });
});

describe('openaiApiKey', () => {
  it('detects project, service-account and legacy keys', () => {
    expectWholeMatch(openaiApiKey, OPENAI_PROJECT);
    expectWholeMatch(openaiApiKey, fakeToken('sk-', 'svcacct-', filler(60, B64URL)));
    expectWholeMatch(openaiApiKey, OPENAI_LEGACY);
  });

  it('does not claim Anthropic keys', () => {
    expect(findIn(openaiApiKey, ANTHROPIC)).toEqual([]);
  });

  it('rejects generic sk- strings without the OpenAI structure', () => {
    expect(findIn(openaiApiKey, fakeToken('sk-', filler(48, ALNUM)))).toEqual([]);
    expect(findIn(openaiApiKey, 'pip install scikit-learn sk-learn')).toEqual([]);
  });
});

describe('jwt', () => {
  it('detects signed and unsigned tokens', () => {
    expectWholeMatch(jwt, JWT);
    expectWholeMatch(jwt, `${base64UrlJson({ alg: 'none' })}.${JWT_PAYLOAD}.`);
  });

  it('finds a token in an Authorization header and excludes the final period', () => {
    expect(valuesIn(jwt, `Authorization: Bearer ${JWT}.`)).toEqual([JWT]);
  });

  it('rejects tokens whose header is not JSON with an "alg" field', () => {
    expect(findIn(jwt, `${base64UrlJson({ typ: 'JWT' })}.${JWT_PAYLOAD}.sig`)).toEqual([]);
    expect(findIn(jwt, `eyJub3QganNvbg.${JWT_PAYLOAD}.sig`)).toEqual([]);
  });

  it('rejects tokens whose payload is not JSON', () => {
    expect(findIn(jwt, `${JWT_HEADER}.eyJub3QganNvbg.sig`)).toEqual([]);
  });
});

describe('privateKey', () => {
  it.each([
    'PRIVATE KEY',
    'RSA PRIVATE KEY',
    'EC PRIVATE KEY',
    'OPENSSH PRIVATE KEY',
    'ENCRYPTED PRIVATE KEY',
    'PGP PRIVATE KEY BLOCK',
  ])('detects a complete %s block', (label) => {
    expectWholeMatch(privateKey, pem(label));
  });

  it('detects a block inside other text', () => {
    const block = pem('RSA PRIVATE KEY');
    expect(valuesIn(privateKey, `Ecco la chiave:\n${block}\nfunziona?`)).toEqual([block]);
  });

  it('detects a truncated block (no END line) up to the last base64 line', () => {
    const header = fakeToken('-----BEGIN ', 'PRIVATE KEY', '-----');
    const truncated = `${header}\nTUlJRkFLRUZBS0VGQUtF\nRkFLRUZBS0VGQUtFRkFL`;
    expect(valuesIn(privateKey, `${truncated}\nperché non funziona?`)).toEqual([truncated]);
  });

  it('ignores public keys and certificates', () => {
    expect(findIn(privateKey, pem('PUBLIC KEY'))).toEqual([]);
    expect(findIn(privateKey, pem('CERTIFICATE'))).toEqual([]);
  });
});
