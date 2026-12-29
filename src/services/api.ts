export class ApiError extends Error {
  status: number;
  fields: Record<string, string>;
  body: Record<string, unknown>;
  constructor(status: number, message: string, body: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.body = body;
    this.fields = (body.fields as Record<string, string>) ?? {};
  }
}

/** Every call to the server goes through here, so sign-out and outages are noticed in one place. */
export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, { method, headers: method === 'GET' ? {} : { 'content-type': 'application/json' }, body: method === 'GET' ? undefined : JSON.stringify(body ?? {}) });
  } catch {
    window.dispatchEvent(new Event('portal:offline'));
    throw new ApiError(0, 'We cannot reach the hospital’s online services. Please try again shortly.');
  }
  const data = await res.json().catch(() => ({}));
  if (res.ok) return data as T;
  if (data.offline) window.dispatchEvent(new Event('portal:offline'));
  if (res.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event('portal:signed-out'));
  throw new ApiError(res.status, data.error ?? 'Something went wrong. Please try again.', data);
}
