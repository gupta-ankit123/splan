import { NextResponse } from 'next/server';
import { ZodError, type ZodTypeAny, type z } from 'zod';
import { DomainError } from '@studypath/core';
import './bootstrap.js';
import { getCurrentUser, type SessionUser } from './auth.js';

export type Handler = (ctx: {
  user: SessionUser;
  req: Request;
  params: Record<string, string>;
}) => Promise<unknown>;

const CODE_TO_STATUS: Record<string, number> = {
  VALIDATION_FAILED: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE: 422,
  RATE_LIMITED: 429,
  INTERNAL: 500,
};

function errorResponse(code: string, message: string, details?: unknown) {
  return NextResponse.json(
    { error: { code, message, ...(details !== undefined ? { details } : {}) } },
    { status: CODE_TO_STATUS[code] ?? 500 },
  );
}

/**
 * Wrap a route handler: resolve the user, run the handler, and map domain and
 * validation errors to the standard envelope (docs/03-api.md).
 */
export function route(handler: Handler) {
  return async (req: Request, context: { params: Promise<Record<string, string>> }) => {
    try {
      const user = await getCurrentUser();
      const params = (await context?.params) ?? {};
      const result = await handler({ user, req, params });
      if (result instanceof NextResponse) return result;
      return NextResponse.json(result ?? { ok: true });
    } catch (err) {
      if (err instanceof DomainError) return errorResponse(err.code, err.message, err.details);
      if (err instanceof ZodError) {
        return errorResponse('VALIDATION_FAILED', 'Invalid request', err.format());
      }
      console.error('Unhandled route error:', err);
      return errorResponse('INTERNAL', 'Something went wrong');
    }
  };
}

export async function parseBody<S extends ZodTypeAny>(
  req: Request,
  schema: S,
): Promise<z.infer<S>> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new DomainError('VALIDATION_FAILED', 'Expected a JSON body');
  }
  return schema.parse(json);
}

export function created<T>(body: T, status = 201) {
  return NextResponse.json(body, { status });
}
