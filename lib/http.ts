import { NextResponse } from "next/server";

export function jsonResponse(
  body: unknown,
  status = 200
): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export function errorResponse(
  message: string,
  status = 400,
  extra: Record<string, unknown> = {}
): NextResponse {
  return jsonResponse({ error: message, ...extra }, status);
}

export async function readJsonObject(
  request: Request
): Promise<Record<string, unknown> | null> {
  try {
    const body = (await request.json()) as unknown;
    if (!body || typeof body !== "object" || Array.isArray(body)) return null;
    return body as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * Lightweight same-origin check for state-changing requests. Requests without
 * an Origin header (server-to-server, curl) are allowed through; browsers send
 * Origin for cross-site POSTs.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === request.headers.get("host");
  } catch {
    return false;
  }
}
