/** An error whose message is safe to show on screen. */
export class UserError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export function json(data, { status = 200, cookies = [] } = {}) {
  const headers = new Headers({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  for (const cookie of cookies) headers.append('Set-Cookie', cookie);
  return new Response(JSON.stringify(data), { status, headers });
}

/** Wraps a handler: blocks cross-site writes and turns errors into JSON. */
export function handle(handler) {
  return async (request) => {
    try {
      const { origin } = new URL(request.url);
      if (request.method !== 'GET' && request.headers.get('origin') !== origin) {
        throw new UserError('This request came from another site.', 403);
      }
      return await handler(request);
    } catch (error) {
      if (error instanceof UserError) return json({ error: error.message }, { status: error.status });
      console.error(error);
      return json({ error: 'Something went wrong on the server. Try again.' }, { status: 500 });
    }
  };
}

export async function readBody(request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') throw new UserError('The request was empty or unreadable.');
  return body;
}

export function readCookie(request, name) {
  for (const part of (request.headers.get('cookie') ?? '').split(';')) {
    const [key, value] = part.trim().split('=');
    if (key === name) return value;
  }
  return undefined;
}

export const makeCookie = (name, value, maxAge) =>
  `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
