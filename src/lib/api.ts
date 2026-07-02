import { NextResponse } from "next/server";
import {
  getCurrentUser,
  requireAdmin,
  requireUser,
  type CurrentUser,
} from "./session";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export function error(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

type Handler<TParams = Record<string, string>> = (ctx: {
  req: Request;
  params: TParams;
  user: CurrentUser;
}) => Promise<NextResponse> | NextResponse;

type AdminHandler<TParams = Record<string, string>> = (ctx: {
  req: Request;
  params: TParams;
  user: CurrentUser;
}) => Promise<NextResponse> | NextResponse;

/** Wrap a route handler so it requires an authenticated user. */
export function withUser<TParams = Record<string, string>>(handler: Handler<TParams>) {
  return async (
    req: Request,
    ctx: { params: Promise<TParams> },
  ): Promise<NextResponse> => {
    try {
      const user = await requireUser();
      const params = await ctx.params;
      return await handler({ req, params, user });
    } catch (e) {
      if (e instanceof Error && e.message === "UNAUTHORIZED") {
        return error("Authentication required", 401);
      }
      if (e instanceof Error && e.message === "FORBIDDEN") {
        return error("Forbidden", 403);
      }
      console.error("[withUser] error", e);
      return error("Internal server error", 500);
    }
  };
}

/** Wrap a route handler so it requires an admin user. */
export function withAdmin<TParams = Record<string, string>>(
  handler: AdminHandler<TParams>,
) {
  return async (
    req: Request,
    ctx: { params: Promise<TParams> },
  ): Promise<NextResponse> => {
    try {
      const user = await requireAdmin();
      const params = await ctx.params;
      return await handler({ req, params, user });
    } catch (e) {
      if (e instanceof Error && e.message === "UNAUTHORIZED") {
        return error("Authentication required", 401);
      }
      if (e instanceof Error && e.message === "FORBIDDEN") {
        return error("Forbidden", 403);
      }
      console.error("[withAdmin] error", e);
      return error("Internal server error", 500);
    }
  };
}

export { getCurrentUser };
