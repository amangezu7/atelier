import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { RepoError } from "./repo/local";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const json = <T>(data: T, status = 200) => NextResponse.json(data, { status });

/** Wrap a route handler with consistent error responses. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof ZodError) {
        const issue = e.issues[0];
        return json({ error: issue ? `${issue.path.join(".") || "input"}: ${issue.message}` : "Invalid input", issues: e.issues }, 400);
      }
      if (e instanceof HttpError || e instanceof RepoError) return json({ error: e.message }, e.status);
      console.error("[api]", e);
      return json({ error: "Something went wrong on the server." }, 500);
    }
  };
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new HttpError(400, "Request body must be JSON");
  }
}

export const notFound = (what = "Not found") => new HttpError(404, what);
