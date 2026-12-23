// RFC 9457 problem details exactly as the OpenAPI Problem schema defines
// them, with the contract's errorCode vocabulary and type URIs.
import { PROBLEM_TYPES } from './constants.js';
import type { components } from './generated/openapi.js';

export type Problem = components['schemas']['Problem'];
export type ErrorCode = Problem['errorCode'];
export type ProblemFieldError = NonNullable<Problem['errors']>[number];

export const PROBLEM_TITLES: Record<ErrorCode, string> = {
  validation_failed: 'The request did not validate',
  not_found: 'No such resource',
  unauthorized: 'Missing or invalid service token',
  idempotency_conflict: 'Idempotency-Key already used with a different body',
  snapshot_in_progress: 'The snapshot is still being processed; retry later',
  internal_error: 'Something went wrong',
};

export const PROBLEM_STATUSES: Record<ErrorCode, number> = {
  validation_failed: 400,
  not_found: 404,
  unauthorized: 401,
  idempotency_conflict: 409,
  snapshot_in_progress: 503,
  internal_error: 500,
};

export interface ProblemOptions {
  detail?: string;
  instance?: string;
  errors?: ProblemFieldError[];
}

/** Builds a Problem body for an errorCode. */
export function problem(code: ErrorCode, { detail, instance, errors }: ProblemOptions = {}): Problem {
  return {
    type: PROBLEM_TYPES[code],
    title: PROBLEM_TITLES[code],
    status: PROBLEM_STATUSES[code],
    errorCode: code,
    ...(detail ? { detail } : {}),
    ...(instance ? { instance } : {}),
    ...(errors && errors.length ? { errors } : {}),
  };
}

/** A Response carrying a Problem body as application/problem+json. */
export function problemResponse(code: ErrorCode, options: ProblemOptions = {}, headers: HeadersInit = {}): Response {
  const merged = new Headers(headers);
  if (!merged.has('content-type')) merged.set('content-type', 'application/problem+json');
  return new Response(JSON.stringify(problem(code, options)), { status: PROBLEM_STATUSES[code], headers: merged });
}

/** Thrown anywhere in a handler; an error middleware turns it into problemResponse. */
export class ProblemError extends Error {
  constructor(readonly errorCode: ErrorCode, readonly options: ProblemOptions = {}) {
    super(options.detail ?? PROBLEM_TITLES[errorCode]);
    this.name = 'ProblemError';
  }
  toResponse(headers?: HeadersInit): Response {
    return problemResponse(this.errorCode, this.options, headers);
  }
}

/** Maps zod issues onto the Problem errors array. Accepts any object with zod-shaped issues so no zod import is needed here. */
export function issuesToErrors(error: { issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string }> }): ProblemFieldError[] {
  return error.issues.map((issue) => ({ path: issue.path.map(String).join('.') || '(root)', message: issue.message }));
}
