// A small XRPC client. Methods are named by NSID: GET for queries, POST for procedures.

export class XrpcError extends Error {
	constructor(
		public nsid: string,
		public status: number,
		public code: string,
		message: string
	) {
		super(message);
	}
}

export interface XrpcOptions {
	params?: Record<string, string | number | undefined>;
	body?: unknown;
	token?: string;
	timeoutMs?: number;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function xrpc<T = any>(base: string, method: 'GET' | 'POST', nsid: string, opts: XrpcOptions = {}): Promise<T> {
	const url = new URL(`${base}/xrpc/${nsid}`);
	for (const [k, v] of Object.entries(opts.params ?? {})) if (v !== undefined) url.searchParams.set(k, String(v));
	const headers: Record<string, string> = {};
	if (opts.body !== undefined) headers['content-type'] = 'application/json; charset=utf-8';
	if (opts.token) headers.authorization = `Bearer ${opts.token}`;
	let res: Response;
	try {
		res = await fetch(url, {
			method,
			headers,
			body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
			signal: AbortSignal.timeout(opts.timeoutMs ?? 15000)
		});
	} catch (e) {
		throw new XrpcError(nsid, 0, 'Unreachable', `${new URL(base).host} did not answer ${nsid}: ${(e as Error).message}`);
	}
	const text = await res.text();
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	let data: any = {};
	try {
		data = text ? JSON.parse(text) : {};
	} catch {
		data = { message: text.slice(0, 300) };
	}
	if (!res.ok) throw new XrpcError(nsid, res.status, String(data.error ?? res.status), String(data.message ?? data.error ?? res.statusText));
	return data as T;
}

/** Fetch JSON from a plain HTTP endpoint, with a timeout. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function getJson<T = any>(url: string, init: RequestInit = {}, timeoutMs = 6000): Promise<T> {
	const res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
	if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
	return (await res.json()) as T;
}

/** Run tasks with a small concurrency limit. */
export async function pool<T>(items: T[], limit: number, fn: (item: T) => Promise<void>): Promise<void> {
	let i = 0;
	const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
		while (i < items.length) await fn(items[i++]);
	});
	await Promise.all(workers);
}
