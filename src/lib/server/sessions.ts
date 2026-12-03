// Demo sessions. The server signs in to each demo account with one shared
// password from the environment and keeps the tokens in memory. No token ever
// reaches a browser. This is a stand-in for AT Protocol OAuth, and the
// interface says so.

import { cast, handleFor, type Cast } from './cast.ts';
import { config } from './config.ts';
import { hub } from './hub.ts';
import { xrpc, XrpcError } from './xrpc.ts';

interface Session {
	did: string;
	handle: string;
	accessJwt: string;
	refreshJwt: string;
}

const sessions = new Map<string, Session>();

export const hasSession = (key: string) => sessions.has(key);

function keep(c: Cast, s: { did: string; handle?: string; accessJwt: string; refreshJwt: string }): Session {
	const session = { did: s.did, handle: s.handle ?? handleFor(c), accessJwt: s.accessJwt, refreshJwt: s.refreshJwt };
	sessions.set(c.key, session);
	hub.account({ did: s.did, handle: session.handle, key: c.key, role: c.role, about: c.about, session: true });
	return session;
}

async function signIn(c: Cast): Promise<Session> {
	const s = await xrpc(config.pdsUrl, 'POST', 'com.atproto.server.createSession', {
		body: { identifier: handleFor(c), password: config.demoPassword }
	});
	return keep(c, s);
}

/** At start-up: open a session for every demo account that already exists. */
export async function signInExisting(): Promise<void> {
	if (!config.demoPassword || !hub.network.handleDomain) return;
	for (const c of cast) {
		if (sessions.has(c.key)) continue;
		try {
			await signIn(c);
		} catch {
			// The account does not exist yet, or was made with another password.
		}
	}
}

/** Create any demo account that does not exist, and sign in to all of them. */
export async function createAccounts(): Promise<{ key: string; error: string }[]> {
	const failed: { key: string; error: string }[] = [];
	for (const c of cast) {
		if (sessions.has(c.key)) continue;
		try {
			await signIn(c);
			continue;
		} catch {
			// Not there yet: create it.
		}
		try {
			const s = await xrpc(config.pdsUrl, 'POST', 'com.atproto.server.createAccount', {
				body: { handle: handleFor(c), email: `${c.prefix}@${config.emailDomain}`, password: config.demoPassword }
			});
			keep(c, s);
		} catch (e) {
			const msg = (e as Error).message;
			failed.push({
				key: c.key,
				error: /already|taken|not available/i.test(msg)
					? `${handleFor(c)} already exists, but DEMO_PASSWORD does not open it. Set DEMO_PASSWORD to the password the demo accounts were created with.`
					: msg
			});
		}
	}
	return failed;
}

/** Call the PDS as one demo account, renewing its session when the token has expired. */
export async function asActor<T>(key: string, fn: (token: string, did: string) => Promise<T>): Promise<T> {
	const c = cast.find((x) => x.key === key);
	let s = sessions.get(key);
	if (!c || !s) throw new Error('No demo session is open for this account.');
	try {
		return await fn(s.accessJwt, s.did);
	} catch (e) {
		const expired = e instanceof XrpcError && (e.code === 'ExpiredToken' || e.code === 'InvalidToken' || e.status === 401);
		if (!expired) throw e;
	}
	try {
		const r = await xrpc(config.pdsUrl, 'POST', 'com.atproto.server.refreshSession', { token: s.refreshJwt });
		s = keep(c, r);
	} catch {
		s = await signIn(c);
	}
	return fn(s.accessJwt, s.did);
}
