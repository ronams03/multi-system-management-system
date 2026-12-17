/**
 * Framework-agnostic envelope + auth for the Elysia API.
 * Same wire shape the old Next.js route handlers returned:
 *   success -> { ok: true,  data, meta }
 *   failure -> { ok: false, error: { code, message, details? } }
 */

export const DEMO_TOKENS: Record<
  string,
  { role: string; scopes: string[]; actor: string }
> = {
  "nexus-demo-token": { role: "admin", scopes: ["*"], actor: "Platform Admin" },
  "faculty-token": {
    role: "faculty",
    scopes: [
      "attendance:write",
      "grades:write",
      "grades:read",
      "students:read",
      "survey:respond",
    ],
    actor: "Faculty API",
  },
  "registrar-token": {
    role: "registrar",
    scopes: ["enrollment:write", "enrollment:read", "students:read", "analytics:read"],
    actor: "Registrar API",
  },
  "analyst-token": {
    role: "analyst",
    scopes: ["analytics:read", "grades:read", "enrollment:read"],
    actor: "Analyst API",
  },
};

export interface ApiErrorBody {
  ok: false;
  error: { code: string; message: string; details?: unknown };
}

export function apiOkBody(data: unknown) {
  return {
    ok: true as const,
    data,
    meta: { generatedAt: new Date().toISOString(), version: "4.2", runtime: "elysia" },
  };
}

export function apiErrorBody(code: string, message: string, details?: unknown): ApiErrorBody {
  return details === undefined
    ? { ok: false, error: { code, message } }
    : { ok: false, error: { code, message, details } };
}

type TokenEntry = (typeof DEMO_TOKENS)[keyof typeof DEMO_TOKENS];

export type AuthorizeResult =
  | { entry: TokenEntry }
  | { error: ApiErrorBody; status: 401 | 403 };

/** Bearer-token check with scope enforcement (same demo tokens/scopes as before).
 *  Accepts Elysia's plain header record (keys are lowercase). */
export function authorize(
  headers: Record<string, string | undefined>,
  scope?: string,
): AuthorizeResult {
  const header = headers["authorization"] ?? headers["Authorization"] ?? "";
  if (!header.toLowerCase().startsWith("bearer ")) {
    return {
      status: 401,
      error: apiErrorBody(
        "missing_token",
        "Missing bearer token. Send Authorization: Bearer nexus-demo-token.",
      ),
    };
  }
  const token = header.slice(7).trim();
  const entry = DEMO_TOKENS[token];
  if (!entry) {
    return {
      status: 401,
      error: apiErrorBody("invalid_token", "The supplied bearer token is not recognised."),
    };
  }
  if (scope && !entry.scopes.includes("*") && !entry.scopes.includes(scope)) {
    return {
      status: 403,
      error: apiErrorBody(
        "insufficient_scope",
        `Role "${entry.role}" cannot perform ${scope}.`,
      ),
    };
  }
  return { entry };
}

export const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Authorization,Content-Type",
  "Cache-Control": "no-store",
};
