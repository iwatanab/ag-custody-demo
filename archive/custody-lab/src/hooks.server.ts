import type { Handle, ServerInit } from '@sveltejs/kit/hooks';
import { building } from '$app/env';
import { boot } from '#lib/server/boot.ts';
import { allowed, COOKIE } from '#lib/server/gate.ts';

export const init: ServerInit = () => {
	if (!building) boot();
};

const OPEN = new Set(['/login', '/api/login', '/health', '/favicon.svg']);

export const handle: Handle = async ({ event, resolve }) => {
	const path = event.url.pathname;
	if (!OPEN.has(path) && !path.startsWith('/_app/') && !allowed(event.cookies.get(COOKIE))) {
		if (path.startsWith('/api/')) return Response.json({ error: 'Enter the access code first.' }, { status: 401 });
		return new Response(null, { status: 303, headers: { location: `/login?next=${encodeURIComponent(path + event.url.search)}` } });
	}
	const response = await resolve(event);
	response.headers.set('x-frame-options', 'SAMEORIGIN');
	response.headers.set('referrer-policy', 'same-origin');
	return response;
};
