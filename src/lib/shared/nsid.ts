/** The record types this demo reads and writes. */
export const NS = {
	activity: 'org.hypercerts.claim.activity',
	feature: 'org.hypercerts.entity.feature',
	location: 'app.certified.location',
	collection: 'org.hypercerts.collection',
	measurement: 'org.hypercerts.context.measurement',
	evaluation: 'org.hypercerts.context.evaluation',
	ack: 'org.hypercerts.context.acknowledgement',
	badgeDef: 'app.certified.badge.definition',
	badgeAward: 'app.certified.badge.award',
	badgeResponse: 'app.certified.badge.response',
	issuance: 'com.marnalun.custody.issuance',
	transfer: 'com.marnalun.custody.transfer',
	transformation: 'com.marnalun.custody.transformation',
	retirement: 'com.marnalun.custody.retirement',
	strongRef: 'com.atproto.repo.strongRef'
} as const;

export const METRIC = {
	harvest: 'harvested quantity',
	score: 'carbon intensity'
} as const;

export interface AtUri {
	did: string;
	collection: string;
	rkey: string;
}

export function parseAtUri(uri: string): AtUri | null {
	const m = /^at:\/\/([^/]+)\/([^/]+)\/([^/]+)$/.exec(uri);
	return m ? { did: m[1], collection: m[2], rkey: m[3] } : null;
}

export function atUri(did: string, collection: string, rkey: string): string {
	return `at://${did}/${collection}/${rkey}`;
}

/** Last segment of an NSID: `org.hypercerts.claim.activity` gives `activity`. */
export function shortType(nsid: string | undefined): string {
	if (!nsid) return '';
	const parts = nsid.split('.');
	const last = parts[parts.length - 1];
	const prev = parts[parts.length - 2];
	return prev === 'badge' ? `badge.${last}` : last;
}

/** A custom type is one this project defined, not a published standard. */
export function isCustom(nsid: string | undefined): boolean {
	return !!nsid && nsid.startsWith('com.marnalun.');
}
