import { describe, expect, it } from 'vitest';
import { ProblemError, problemResponse } from './problems.js';

describe('problemResponse headers', () => {
  const pairs: [string, string][] = [['access-control-allow-origin', '*'], ['www-authenticate', 'Bearer']];
  const forms: [string, HeadersInit][] = [
    ['a plain object', Object.fromEntries(pairs)],
    ['a Headers instance', new Headers(pairs)],
    ['an array of pairs', pairs],
  ];
  it.each(forms)('keeps headers given as %s', (_form, headers) => {
    for (const res of [problemResponse('unauthorized', {}, headers), new ProblemError('unauthorized').toResponse(headers)]) {
      expect(res.headers.get('access-control-allow-origin')).toBe('*');
      expect(res.headers.get('www-authenticate')).toBe('Bearer');
      expect(res.headers.get('content-type')).toBe('application/problem+json');
      expect([...res.headers.keys()]).toHaveLength(3);
    }
  });
  it('keeps a content type the caller supplies, however it is cased', () => {
    expect(problemResponse('not_found', {}, { 'Content-Type': 'application/json' }).headers.get('content-type')).toBe('application/json');
  });
});

describe('snapshot_in_progress', () => {
  it('is a retryable 503, distinct from the terminal idempotency conflict', async () => {
    const res = problemResponse('snapshot_in_progress');
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ status: 503, errorCode: 'snapshot_in_progress', type: 'https://api.dogadopt.co.uk/problems/snapshot-in-progress' });
    expect(problemResponse('idempotency_conflict').status).toBe(409);
  });
});
