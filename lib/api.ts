import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "./session";
import { UNIQUE_VIOLATION } from "./db";
import type { Role, Session } from "./auth";

/* -------------------------------------------------------------------------- */
/*                              Route helpers                                  */
/* -------------------------------------------------------------------------- */

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public data: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

type Ctx = { params: Promise<Record<string, string>> };

/** Wraps a handler so thrown ApiErrors / DB errors become clean JSON responses. */
export function route(handler: (req: Request, ctx: Ctx) => Promise<Response>) {
  return async (req: Request, ctx: Ctx) => {
    try {
      return await handler(req, ctx);
    } catch (err) {
      if (err instanceof ApiError) {
        return NextResponse.json({ error: err.message, ...err.data }, { status: err.status });
      }
      if ((err as { code?: string })?.code === UNIQUE_VIOLATION) {
        return NextResponse.json(
          { error: "That code already exists. Nothing was saved; please try again." },
          { status: 409 },
        );
      }
      console.error(err);
      return NextResponse.json({ error: "Something went wrong on the server" }, { status: 500 });
    }
  };
}

export async function requireSession(role?: Role): Promise<Session> {
  const session = await getSession();
  if (!session) throw new ApiError(401, "Your session has expired. Please sign in again.");
  if (role === "admin" && session.role !== "admin") throw new ApiError(403, "Admin access required");
  return session;
}

export async function parseBody<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  let json: unknown = {};
  try {
    const text = await req.text();
    json = text ? JSON.parse(text) : {};
  } catch {
    throw new ApiError(400, "Invalid JSON body");
  }
  const result = schema.safeParse(json);
  if (!result.success) {
    const issue = result.error.issues[0];
    const field = issue?.path.join(".");
    throw new ApiError(400, field ? `${field}: ${issue.message}` : issue?.message ?? "Invalid input");
  }
  return result.data;
}

export async function parseId(ctx: Ctx, key = "id") {
  const raw = (await ctx.params)[key];
  const id = Number(raw);
  if (!Number.isSafeInteger(id) || id <= 0) throw new ApiError(400, "Invalid id");
  return id;
}

/** Escape LIKE wildcards so user input is matched literally. */
export function likePattern(q: string) {
  return `%${q.replace(/[\\%_]/g, "\\$&")}%`;
}
