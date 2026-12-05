// The access gate. Because this app can write to the network, a deployed copy
// asks for a code before it shows anything. The cookie holds a keyed hash of
// the code, never the code itself.

import { createHmac, timingSafeEqual } from 'node:crypto';
import { config } from './config.ts';

export const COOKIE = 'lab_access';

export function token(): string {
	return createHmac('sha256', config.accessCode).update('custody-lab-access-v1').digest('hex');
}

export function matches(code: unknown): boolean {
	if (typeof code !== 'string' || !config.accessCode) return false;
	const a = createHmac('sha256', 'cmp').update(code).digest();
	const b = createHmac('sha256', 'cmp').update(config.accessCode).digest();
	return timingSafeEqual(a, b);
}

export function allowed(cookie: string | undefined): boolean {
	if (!config.accessCode) return true;
	if (!cookie) return false;
	const want = Buffer.from(token());
	const got = Buffer.from(cookie);
	return want.length === got.length && timingSafeEqual(want, got);
}
