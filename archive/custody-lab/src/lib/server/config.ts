// Everything the server needs to know comes from environment variables.
// Nothing secret is stored in the repository or sent to a browser.

const env = process.env;
const trim = (v: string | undefined) => (v ?? '').trim().replace(/\/+$/, '');
const flag = (v: string | undefined) => /^(1|true|yes|on)$/i.test((v ?? '').trim());

const pdsUrl = trim(env.PDS_URL) || 'http://localhost:2583';

export const config = {
	pdsUrl,
	plcUrl: trim(env.PLC_URL),
	relayUrl: trim(env.RELAY_URL),
	jetstreamUrl: trim(env.JETSTREAM_URL),
	tapUrl: trim(env.TAP_URL),
	tapPassword: env.TAP_ADMIN_PASSWORD ?? '',
	hyperindexUrl: trim(env.HYPERINDEX_URL),
	/** The password shared by the demo accounts. Without it the app can only watch. */
	demoPassword: env.DEMO_PASSWORD ?? '',
	emailDomain: (env.DEMO_EMAIL_DOMAIN ?? '').trim() || 'example.com',
	/** When set, every page and endpoint asks for this code first. */
	accessCode: env.ACCESS_CODE ?? '',
	/** Watch and explore only: no account creation, no writes. */
	readOnly: flag(env.READ_ONLY),
	/** Local development only: stand in for Relay, Jetstream, Tap and Hyperindex. Always labelled. */
	simulate: flag(env.SIMULATE_DOWNSTREAM),
	networkName: (env.NETWORK_NAME ?? '').trim() || new URL(pdsUrl).host
};

/** http(s) to ws(s), for the services that speak WebSocket. */
export function wsUrl(base: string): string {
	return base.replace(/^http/i, 'ws');
}

/** A URL that is safe to show: no credentials, no query string. */
export function publicUrl(u: string): string {
	try {
		const x = new URL(u);
		return `${x.protocol}//${x.host}${x.pathname === '/' ? '' : x.pathname}`;
	} catch {
		return '';
	}
}
