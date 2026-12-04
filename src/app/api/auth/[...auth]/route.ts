import { getAuth } from "../../../../lib/auth/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const path = new URL(request.url).pathname;
  if (path !== "/api/auth/sign-in/email" && path !== "/api/auth/sign-out") {
    return new Response(null, { status: 404 });
  }

  const auth = getAuth();
  if (!auth) return new Response(null, { status: 503 });

  try {
    const response = await auth.handler(request);
    const headers = new Headers({ "Cache-Control": "no-store" });

    for (const cookie of response.headers.getSetCookie())
      headers.append("Set-Cookie", cookie);
    const retryAfter = response.headers.get("Retry-After");
    if (retryAfter) headers.set("Retry-After", retryAfter);

    return new Response(null, {
      status: response.ok
        ? 204
        : response.status >= 500
          ? 503
          : response.status,
      headers,
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
