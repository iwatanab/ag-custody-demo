// Calls to this app's own server. Browsers never talk to the network directly.

import type { WriteRequest, WriteResult } from '#lib/shared/types.ts';

export class ApiError extends Error {
	constructor(
		message: string,
		public hint?: string,
		public status = 0
	) {
		super(message);
	}
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function call<T = any>(path: string, body?: unknown, gate = true): Promise<T> {
	let res: Response;
	try {
		res = await fetch(path, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
	} catch {
		throw new ApiError('The app server did not answer.', 'Check your connection and try again.');
	}
	if (res.status === 401 && gate) {
		location.href = `/login?next=${encodeURIComponent(location.pathname + location.search)}`;
		throw new ApiError('Enter the access code first.');
	}
	const data = await res.json().catch(() => ({}));
	if (!res.ok) throw new ApiError(String(data.error ?? res.statusText), data.hint, res.status);
	return data as T;
}

export const api = {
	write: (req: WriteRequest) => call<WriteResult>('/api/write', req),
	check: (collection: string, record: unknown, rkey?: string) =>
		call<{ status: string; error?: string }>('/api/check', { collection, record, rkey }),
	template: (collection: string) => call<{ record: Record<string, unknown> }>(`/api/check?collection=${encodeURIComponent(collection)}`),
	storyline: (op: 'setup' | 'next' | 'all' | 'pause' | 'reset') => call<{ ok: boolean; error?: string }>('/api/storyline', { op }),
	identity: (did: string) => call<{ document: unknown; log: unknown[] }>(`/api/identity?did=${encodeURIComponent(did)}`),
	lexicons: () =>
		call<{ lexicons: { id: string; description: string; kind: string; key?: string; required: string[]; custom: boolean }[] }>('/api/lexicons'),
	lexicon: (id: string) => call<{ lexicon: unknown }>(`/api/lexicons?id=${encodeURIComponent(id)}`),
	history: (uri: string) => call<{ versions: { id: string; cid: string; action: string; observedAt: string }[]; error?: string }>(`/api/history?uri=${encodeURIComponent(uri)}`),
	login: (code: string) => call<{ ok: boolean }>('/api/login', { code }, false)
};

/** SHA-256 of some text, as the base64url string an RFC 6920 "ni" URI carries. */
export async function digestOf(text: string): Promise<string> {
	const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
	let bin = '';
	for (const b of new Uint8Array(hash)) bin += String.fromCharCode(b);
	return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
