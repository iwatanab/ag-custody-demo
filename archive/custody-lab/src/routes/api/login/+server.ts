import type { RequestHandler } from './$types';
import { COOKIE, matches, token } from '#lib/server/gate.ts';

let failures = 0;
let since = Date.now();

export const POST: RequestHandler = async ({ request, cookies, url }) => {
	if (Date.now() - since > 60_000) {
		failures = 0;
		since = Date.now();
	}
	if (failures >= 20) return Response.json({ error: 'Too many attempts. Wait a minute.' }, { status: 429 });
	const body = await request.json().catch(() => ({}));
	if (!matches(body.code)) {
		failures++;
		return Response.json({ error: 'That is not the access code.' }, { status: 401 });
	}
	cookies.set(COOKIE, token(), { path: '/', httpOnly: true, sameSite: 'lax', secure: url.protocol === 'https:', maxAge: 60 * 60 * 24 * 14 });
	return Response.json({ ok: true });
};
