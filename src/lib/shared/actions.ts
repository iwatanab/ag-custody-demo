// What each user type can sign. Every action builds exactly one record.
// Roles and actions are data: a new action is one entry in ACTIONS.

import type { Account, RoleId } from './types.ts';
import type { World } from './world.ts';
import { METRIC, NS, parseAtUri } from './nsid.ts';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Values = Record<string, any>;

export interface Ctx {
	me: Account;
	world: World;
	/** ISO time the record will carry as createdAt. */
	now: string;
}

export interface Option {
	value: string;
	label: string;
	hint?: string;
}

export interface AllocOption {
	origin: string;
	title: string;
	available: number;
	unit: string;
}

export interface FieldDef {
	name: string;
	label: string;
	type: 'text' | 'longtext' | 'amount' | 'date' | 'datetime' | 'select' | 'multi' | 'allocations' | 'digest';
	required?: boolean;
	help?: string;
	placeholder?: string;
	unit?: string;
	pattern?: RegExp;
	options?: Option[];
	lines?: AllocOption[];
	default?: unknown;
}

export interface Built {
	op: 'create' | 'put';
	collection: string;
	rkey?: string;
	record: Record<string, unknown>;
	/** For a put: the CID of the version being replaced. */
	replaces?: string;
}

export interface ActionDef {
	id: string;
	/** The name of the action, the same on the button, the sheet and the confirmation. */
	label: string;
	collection: string;
	roles: RoleId[];
	intro: string;
	fields: (ctx: Ctx, v: Values) => FieldDef[];
	build: (v: Values, ctx: Ctx) => Built;
	/** What the signer is saying, in plain words. */
	say: (v: Values, ctx: Ctx) => string;
}

// ---------------------------------------------------------------- helpers

const ref = (w: World, uri: unknown) => {
	const r = typeof uri === 'string' ? w.byUri.get(uri) : undefined;
	if (!r) throw new Error('Choose a record that is in view. The one selected is not on the network.');
	return { uri: r.uri, cid: r.cid };
};
const tref = (w: World, uri: unknown) => ({ $type: NS.strongRef, ...ref(w, uri) });
const dayStart = (d: string) => `${d}T00:00:00Z`;
const dayEnd = (d: string) => `${d}T23:59:59Z`;
const day = (iso: unknown) => (typeof iso === 'string' ? iso.slice(0, 10) : '');
const year = (iso: string) => iso.slice(0, 4);
const fmt = (n: unknown) => Number(n).toLocaleString('en-US');
const slug = (s: string) =>
	s
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');

function amount(v: unknown, what: string): string {
	const s = String(v ?? '').trim();
	if (!/^\d+(\.\d+)?$/.test(s) || Number(s) <= 0) throw new Error(`${what} must be a number greater than zero.`);
	return s;
}
function need(v: unknown, what: string): string {
	const s = typeof v === 'string' ? v.trim() : '';
	if (!s) throw new Error(`${what} is missing.`);
	return s;
}
function needDay(v: unknown, what: string): string {
	const s = need(v, what);
	if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error(`${what} must be a date.`);
	return s;
}
/** Drop empty optional members so they are not signed as blanks. */
function clean(o: Record<string, unknown>): Record<string, unknown> {
	const out: Record<string, unknown> = {};
	for (const [k, v] of Object.entries(o)) {
		if (v === undefined || v === null || v === '') continue;
		if (Array.isArray(v) && v.length === 0) continue;
		out[k] = v;
	}
	return out;
}

const withRole = (ctx: Ctx, ...roles: RoleId[]) =>
	ctx.world.accounts.filter((a) => a.role && roles.includes(a.role) && a.did !== ctx.me.did);
const accountOptions = (list: Account[], roleLabel: (r: RoleId) => string): Option[] =>
	list.map((a) => ({ value: a.did, label: a.handle.split('.')[0], hint: a.role ? roleLabel(a.role) : undefined }));

function allocationList(v: Values, ctx: Ctx, what: string) {
	const picked = Object.entries((v.allocations ?? {}) as Record<string, string>).filter(([, q]) => String(q ?? '').trim());
	if (!picked.length) throw new Error(`${what}: enter a quantity for at least one origin.`);
	return picked.map(([origin, q]) => ({
		origin: ref(ctx.world, origin),
		quantity: { value: amount(q, 'Each allocated quantity'), unit: ctx.world.origin(origin)?.unit ?? 'bu' }
	}));
}
function allocationLines(ctx: Ctx): AllocOption[] {
	return ctx.world.balances
		.filter((b) => b.did === ctx.me.did)
		.map((b) => ({
			origin: b.origin,
			title: ctx.world.origin(b.origin)?.title ?? b.origin,
			available: b.balance,
			unit: b.unit
		}));
}
function saidAllocations(v: Values, ctx: Ctx): string {
	const parts = Object.entries((v.allocations ?? {}) as Record<string, string>)
		.filter(([, q]) => String(q ?? '').trim())
		.map(([o, q]) => `${fmt(q)} ${ctx.world.origin(o)?.unit ?? 'bu'} of ${ctx.world.origin(o)?.short ?? 'an origin'}`);
	return parts.length ? parts.join(' and ') : 'nothing yet';
}

// ---------------------------------------------------------------- roles

export interface RoleDef {
	id: RoleId;
	label: string;
	/** For tight spaces such as the launcher. */
	short?: string;
	/** One line: what this party does on the network. */
	does: string;
	tabs: { id: string; label: string }[];
}

export const ROLES: Record<RoleId, RoleDef> = {
	farm: {
		id: 'farm',
		label: 'Farm',
		does: 'Stewards fields, declares the harvest and ships grain.',
		tabs: [
			{ id: 'fields', label: 'Fields' },
			{ id: 'grain', label: 'Grain' }
		]
	},
	agent: {
		id: 'agent',
		label: 'Data agent',
		does: 'Enrols field-seasons for farms and publishes their carbon-intensity scores.',
		tabs: [{ id: 'seasons', label: 'Seasons' }]
	},
	clearinghouse: {
		id: 'clearinghouse',
		label: 'Clearinghouse',
		does: 'Holds the private boundaries and attests that one field carries one claim per period.',
		tabs: [{ id: 'fields', label: 'Fields' }]
	},
	accreditor: {
		id: 'accreditor',
		label: 'Accreditation body',
		short: 'Accreditor',
		does: 'Vouches for verification bodies, for a stated period.',
		tabs: [{ id: 'awards', label: 'Accreditations' }]
	},
	verifier: {
		id: 'verifier',
		label: 'Verification body',
		short: 'Verifier',
		does: 'Gives an opinion on the evidence and seals the exact versions it checked.',
		tabs: [{ id: 'verifications', label: 'Verifications' }]
	},
	registry: {
		id: 'registry',
		label: 'Registry',
		does: 'Witnesses issue and retire so that no quantity is claimed twice.',
		tabs: [
			{ id: 'issued', label: 'Issued' },
			{ id: 'claims', label: 'Retirements' }
		]
	},
	aggregator: {
		id: 'aggregator',
		label: 'Aggregator',
		does: 'Receives grain from farms and ships it on, with the origins it carries.',
		tabs: [{ id: 'grain', label: 'Grain' }]
	},
	processor: {
		id: 'processor',
		label: 'Processor',
		does: 'Turns grain into products and may retire the attribute it holds.',
		tabs: [
			{ id: 'grain', label: 'Grain' },
			{ id: 'claims', label: 'Claims' }
		]
	},
	brand: {
		id: 'brand',
		label: 'Brand',
		does: 'Buys products and retires the attribute against its own emissions inventory.',
		tabs: [
			{ id: 'grain', label: 'Received' },
			{ id: 'claims', label: 'Claims' }
		]
	}
};

/** Which user type each demo account plays. Keys match demo/demo-plan.txt. */
export const CAST_ROLES: Record<string, RoleId> = {
	farmA: 'farm',
	farmB: 'farm',
	farmC: 'farm',
	agent: 'agent',
	clearing: 'clearinghouse',
	accreditor: 'accreditor',
	verifier: 'verifier',
	registry: 'registry',
	aggregator: 'aggregator',
	processor: 'processor',
	brand: 'brand'
};

const roleLabel = (r: RoleId) => ROLES[r].label;

// ---------------------------------------------------------------- actions

const BADGE_TYPES = ['endorsement', 'verification', 'participation', 'certification', 'affiliation', 'recognition'];
const CUSTODY_MODELS = [
	{ value: 'identityPreserved', label: 'Identity preserved' },
	{ value: 'segregated', label: 'Segregated' },
	{ value: 'massBalance', label: 'Mass balance' },
	{ value: 'bookAndClaim', label: 'Book and claim' }
];
const REGIMES = [
	{ value: 'us-45z', label: 'US 45Z clean fuel credit' },
	{ value: 'ghgp-scope3', label: 'GHG Protocol Scope 3' },
	{ value: 'corsia', label: 'CORSIA' },
	{ value: 'ca-lcfs', label: 'California LCFS' }
];
const USDA_METHOD = 'https://www.usda.gov/technical-guidelines-regenerative-biofuel-feedstocks';

const myFields = (ctx: Ctx) => ctx.world.fields.filter((f) => f.owner === ctx.me.did);
const mySeasons = (ctx: Ctx) => ctx.world.origins.filter((o) => o.owner === ctx.me.did);
const myDefinitions = (ctx: Ctx) => ctx.world.definitions.filter((d) => d.did === ctx.me.did);
const myLocations = (ctx: Ctx) => ctx.world.of(NS.location).filter((l) => l.did === ctx.me.did);
const seasonOption = (o: { uri: string; title: string; owner: string }, ctx: Ctx): Option => ({
	value: o.uri,
	label: o.title,
	hint: ctx.world.handle(o.owner)
});

export const ACTIONS: ActionDef[] = [
	{
		id: 'define-badge',
		label: 'Define a badge',
		collection: NS.badgeDef,
		roles: ['accreditor', 'clearinghouse'],
		intro: 'A badge definition says what an award of this badge means. Awards point back at it.',
		fields: (ctx) => {
			const accr = ctx.me.role === 'accreditor';
			return [
				{
					name: 'title',
					label: 'Title',
					type: 'text',
					required: true,
					default: accr ? 'Accredited verification body' : 'Exclusive origin: carbon-intensity attribute'
				},
				{
					name: 'badgeType',
					label: 'Badge type',
					type: 'select',
					required: true,
					options: BADGE_TYPES.map((b) => ({ value: b, label: b })),
					default: accr ? 'certification' : 'verification'
				},
				{
					name: 'description',
					label: 'What an award means',
					type: 'longtext',
					default: accr
						? 'Awarded to a body accredited to verify greenhouse gas statements (ISO 14065). A verification statement counts only while its author holds a valid award.'
						: 'Awarded to a field when no other claim on the carbon-intensity attribute overlaps its boundary during the validity window. Only one such claim may take effect for a given area, period and attribute.'
				}
			];
		},
		build: (v, ctx) => ({
			op: 'create',
			collection: NS.badgeDef,
			record: clean({
				$type: NS.badgeDef,
				badgeType: need(v.badgeType, 'Badge type'),
				title: need(v.title, 'Title'),
				description: v.description,
				allowedIssuers: [{ did: ctx.me.did }],
				createdAt: ctx.now
			})
		}),
		say: (v) => `I define the badge "${v.title ?? ''}". Only I may award it.`
	},
	{
		id: 'accredit-verifier',
		label: 'Accredit a verifier',
		collection: NS.badgeAward,
		roles: ['accreditor'],
		intro: 'An award is a standing fact with a start and an end date. It lives in your repo, not the verifier\'s.',
		fields: (ctx) => {
			const defs = myDefinitions(ctx);
			const y = Number(year(ctx.now));
			return [
				{
					name: 'badge',
					label: 'Badge',
					type: 'select',
					required: true,
					options: defs.map((d) => ({ value: d.uri, label: String(d.value?.title ?? d.rkey) })),
					default: (defs.find((d) => d.value?.badgeType === 'certification') ?? defs[0])?.uri
				},
				{
					name: 'verifier',
					label: 'Verification body',
		short: 'Verifier',
					type: 'select',
					required: true,
					options: accountOptions(withRole(ctx, 'verifier'), roleLabel),
					default: withRole(ctx, 'verifier')[0]?.did
				},
				{ name: 'validFrom', label: 'Valid from', type: 'date', required: true, default: `${y - 1}-01-01` },
				{ name: 'validUntil', label: 'Valid until', type: 'date', required: true, default: `${y + 1}-12-31` },
				{ name: 'note', label: 'Note', type: 'text', default: 'Accredited for agricultural carbon-intensity verification.' }
			];
		},
		build: (v, ctx) => ({
			op: 'create',
			collection: NS.badgeAward,
			record: clean({
				$type: NS.badgeAward,
				badge: ref(ctx.world, v.badge),
				subject: { $type: 'app.certified.defs#did', did: need(v.verifier, 'Verification body') },
				validFrom: dayStart(needDay(v.validFrom, 'Valid from')),
				validUntil: dayEnd(needDay(v.validUntil, 'Valid until')),
				note: v.note,
				createdAt: ctx.now
			})
		}),
		say: (v, ctx) =>
			`I vouch for ${ctx.world.handle(v.verifier)} as an accredited verification body from ${v.validFrom} until ${v.validUntil}.`
	},
	{
		id: 'accept-accreditation',
		label: 'Accept accreditation',
		collection: NS.badgeResponse,
		roles: ['verifier'],
		intro: 'Your response lives in your own repo and points at the exact version of the award.',
		fields: (ctx) => {
			const open = ctx.world.awards.filter((a) => a.subjectDid === ctx.me.did && !a.response);
			return [
				{
					name: 'award',
					label: 'Award',
					type: 'select',
					required: true,
					options: open.map((a) => ({ value: a.uri, label: a.title, hint: `from ${ctx.world.handle(a.by)}` })),
					default: open[0]?.uri
				}
			];
		},
		build: (v, ctx) => ({
			op: 'create',
			collection: NS.badgeResponse,
			record: { $type: NS.badgeResponse, badgeAward: ref(ctx.world, v.award), response: 'accepted', createdAt: ctx.now }
		}),
		say: (v, ctx) => {
			const a = ctx.world.awards.find((x) => x.uri === v.award);
			return `I accept the award "${a?.title ?? ''}" from ${ctx.world.handle(a?.by)}.`;
		}
	},
	{
		id: 'publish-cell',
		label: 'Publish field location',
		collection: NS.location,
		roles: ['farm'],
		intro: 'The public location is a coarse H3 cell. It shows roughly where the field is without revealing the boundary.',
		fields: () => [
			{ name: 'name', label: 'Name', type: 'text', required: true, placeholder: 'Field D, public cell' },
			{
				name: 'cell',
				label: 'H3 cell',
				type: 'text',
				required: true,
				pattern: /^8[0-9a-f]{14}$/,
				placeholder: '872662a6dffffff',
				help: 'A 15-character H3 index. Resolution 7 is about 5 km².'
			},
			{
				name: 'description',
				label: 'Description',
				type: 'longtext',
				default: 'H3 resolution 7 cell (about 5 km2) that contains the field. The exact boundary is not published.'
			}
		],
		build: (v, ctx) => {
			const cell = need(v.cell, 'H3 cell');
			if (!/^8[0-9a-f]{14}$/.test(cell)) throw new Error('H3 cell must be 15 characters: an 8 followed by 14 hex digits.');
			return {
				op: 'create',
				collection: NS.location,
				record: clean({
					$type: NS.location,
					lpVersion: '1.0',
					srs: 'http://www.opengis.net/def/crs/OGC/1.3/CRS84',
					locationType: 'h3',
					location: { $type: 'app.certified.location#string', string: cell },
					name: need(v.name, 'Name'),
					description: v.description,
					createdAt: ctx.now
				})
			};
		},
		say: (v) => `My field lies inside H3 cell ${v.cell ?? ''}. I am not publishing its boundary.`
	},
	{
		id: 'seal-boundary',
		label: 'Seal the boundary',
		collection: NS.location,
		roles: ['farm'],
		intro: 'Only a hash of the boundary is published. The clearinghouse you name holds the document itself.',
		fields: (ctx) => [
			{ name: 'name', label: 'Name', type: 'text', required: true, placeholder: 'Field D, sealed boundary' },
			{
				name: 'clearinghouse',
				label: 'Clearinghouse that holds the boundary',
				type: 'select',
				required: true,
				options: accountOptions(withRole(ctx, 'clearinghouse'), roleLabel),
				default: withRole(ctx, 'clearinghouse')[0]?.did
			},
			{
				name: 'boundary',
				label: 'Boundary (GeoJSON)',
				type: 'digest',
				required: true,
				help: 'Paste the GeoJSON. It stays in this browser. Only its SHA-256 digest is published.'
			},
			{
				name: 'description',
				label: 'Description',
				type: 'longtext',
				default:
					'Hash of the exact GeoJSON boundary, as an RFC 6920 named-information URI. The clearinghouse named in the URI holds the document. Anyone given the document can check it against this hash.'
			}
		],
		build: (v, ctx) => {
			const holder = ctx.world.accounts.find((a) => a.did === v.clearinghouse);
			if (!holder) throw new Error('Choose the clearinghouse that holds the boundary.');
			const digest = need(v.boundary?.digest, 'The boundary digest');
			return {
				op: 'create',
				collection: NS.location,
				record: clean({
					$type: NS.location,
					lpVersion: '1.0',
					srs: 'http://www.opengis.net/def/crs/OGC/1.3/CRS84',
					locationType: 'geojson',
					location: { $type: 'org.hypercerts.defs#uri', uri: `ni://${holder.handle}/sha-256;${digest}` },
					name: need(v.name, 'Name'),
					description: v.description,
					createdAt: ctx.now
				})
			};
		},
		say: (v, ctx) =>
			`The exact boundary has this SHA-256 digest. ${ctx.world.handle(v.clearinghouse)} holds the document; I am publishing only the hash.`
	},
	{
		id: 'register-field',
		label: 'Publish the field',
		collection: NS.feature,
		roles: ['farm'],
		intro: 'The field is the thing. It cites its locations by strong reference, so they cannot change underneath it unnoticed.',
		fields: (ctx, v) => {
			const used = new Set(myFields(ctx).flatMap((f) => ((f.rec.value?.locations ?? []) as { uri: string }[]).map((l) => l.uri)));
			const locs = myLocations(ctx);
			const cells = locs.filter((l) => l.value?.locationType === 'h3' && !used.has(l.uri));
			const bounds = locs.filter((l) => l.value?.locationType === 'geojson' && !used.has(l.uri));
			const title = String(v.title ?? '');
			const b = bounds.find((x) => x.uri === v.boundaryLoc) ?? bounds[0];
			const authority = /^ni:\/\/([^/]+)\//.exec(String(b?.value?.location?.uri ?? ''))?.[1];
			return [
				{ name: 'title', label: 'Field name', type: 'text', required: true, placeholder: 'Field D' },
				{
					name: 'rkey',
					label: 'Record key',
					type: 'text',
					required: true,
					default: slug(title),
					pattern: /^[a-z0-9][a-z0-9-]{0,60}$/,
					help: 'Becomes the last part of the AT-URI.'
				},
				{
					name: 'cellLoc',
					label: 'Public location',
					type: 'select',
					required: true,
					options: cells.map((l) => ({ value: l.uri, label: String(l.value?.name ?? l.rkey), hint: String(l.value?.location?.string ?? '') })),
					default: cells[0]?.uri
				},
				{
					name: 'boundaryLoc',
					label: 'Sealed boundary',
					type: 'select',
					options: bounds.map((l) => ({ value: l.uri, label: String(l.value?.name ?? l.rkey) })),
					default: bounds[0]?.uri
				},
				{
					name: 'sourceId',
					label: 'Clearinghouse Source identifier',
					type: 'text',
					default: authority && title ? `tag:${authority},${year(ctx.now)}:source/src_demo_${slug(title).replace(/-/g, '_')}` : '',
					help: 'How the clearinghouse names this parcel in its own records.'
				}
			];
		},
		build: (v, ctx) => {
			const rkey = need(v.rkey, 'Record key');
			if (!/^[a-z0-9][a-z0-9-]{0,60}$/.test(rkey)) throw new Error('Record key: use lower-case letters, digits and hyphens.');
			return {
				op: 'create',
				collection: NS.feature,
				rkey,
				record: clean({
					$type: NS.feature,
					type: 'zone',
					title: need(v.title, 'Field name'),
					locations: [ref(ctx.world, v.cellLoc), ...(v.boundaryLoc ? [ref(ctx.world, v.boundaryLoc)] : [])],
					sameAs: v.sourceId ? [String(v.sourceId)] : [],
					createdAt: ctx.now
				})
			};
		},
		say: (v) => `"${v.title ?? ''}" is a field I steward. These are its public cell and its sealed boundary.`
	},
	{
		id: 'start-season',
		label: 'Start a season',
		collection: NS.activity,
		roles: ['farm'],
		intro: 'One field-season is the origin everything later points at. It names its period and cites the field\'s public location.',
		fields: (ctx, v) => {
			const fields = myFields(ctx);
			const f = fields.find((x) => x.uri === v.field) ?? fields[0];
			const y = v.endDate ? String(v.endDate).slice(0, 4) : year(ctx.now);
			const agents = withRole(ctx, 'agent');
			return [
				{
					name: 'field',
					label: 'Field',
					type: 'select',
					required: true,
					options: fields.map((x) => ({ value: x.uri, label: x.title, hint: x.cell ?? undefined })),
					default: fields[0]?.uri
				},
				{ name: 'title', label: 'Title', type: 'text', required: true, default: f ? `${f.title}: corn, ${y} season` : '' },
				{
					name: 'shortDescription',
					label: 'What happened on the field',
					type: 'longtext',
					required: true,
					default: `One field-season. Corn planted in spring ${y} and harvested in October ${y}.`
				},
				{ name: 'scope', label: 'Work scope', type: 'text', required: true, default: 'corn' },
				{ name: 'startDate', label: 'Start', type: 'date', required: true, default: `${y}-04-25` },
				{ name: 'endDate', label: 'End', type: 'date', required: true, default: `${y}-10-15` },
				{
					name: 'agent',
					label: 'Data agent',
					type: 'select',
					options: accountOptions(agents, roleLabel),
					default: agents[0]?.did,
					help: 'Named as a contributor. It may act for this season only after you confirm enrolment.'
				},
				{
					name: 'rkey',
					label: 'Record key',
					type: 'text',
					required: true,
					default: f ? `${f.rec.rkey}-${y}` : '',
					pattern: /^[a-z0-9][a-z0-9-]{0,60}$/
				}
			];
		},
		build: (v, ctx) => {
			const f = ctx.world.fields.find((x) => x.uri === v.field && x.owner === ctx.me.did);
			if (!f) throw new Error('Choose one of your fields.');
			if (!f.cellLoc) throw new Error('This field has no public location to cite.');
			const contributors = [
				{
					contributorIdentity: { $type: 'org.hypercerts.claim.activity#contributorIdentity', identity: ctx.me.did },
					contributionDetails: { $type: 'org.hypercerts.claim.activity#contributorRole', role: 'Steward: grew the crop' }
				},
				...(v.agent
					? [
							{
								contributorIdentity: { $type: 'org.hypercerts.claim.activity#contributorIdentity', identity: String(v.agent) },
								contributionDetails: {
									$type: 'org.hypercerts.claim.activity#contributorRole',
									role: 'Data agent: collected the field record'
								}
							}
						]
					: [])
			];
			return {
				op: 'create',
				collection: NS.activity,
				rkey: need(v.rkey, 'Record key'),
				record: {
					$type: NS.activity,
					title: need(v.title, 'Title'),
					shortDescription: need(v.shortDescription, 'The description'),
					workScope: { $type: 'org.hypercerts.claim.activity#workScopeString', scope: need(v.scope, 'Work scope') },
					startDate: dayStart(needDay(v.startDate, 'Start')),
					endDate: dayStart(needDay(v.endDate, 'End')),
					locations: [ref(ctx.world, f.cellLoc.uri)],
					contributors,
					createdAt: ctx.now
				}
			};
		},
		say: (v) => `I grew "${v.title ?? ''}" from ${v.startDate ?? '?'} to ${v.endDate ?? '?'}.`
	},
	{
		id: 'open-program',
		label: 'Open a program',
		collection: NS.collection,
		roles: ['agent'],
		intro: 'A program lists the field-seasons you act for. Listing is not consent: each farm confirms in its own repo.',
		fields: (ctx) => {
			const mine = ctx.world.origins.filter((o) =>
				((o.rec.value?.contributors ?? []) as { contributorIdentity?: { identity?: string } }[]).some(
					(c) => c?.contributorIdentity?.identity === ctx.me.did
				)
			);
			const listed = new Set(ctx.world.programs.filter((p) => p.owner === ctx.me.did).flatMap((p) => p.items));
			return [
				{ name: 'title', label: 'Title', type: 'text', required: true, default: `${year(ctx.now)} low-carbon corn program` },
				{
					name: 'shortDescription',
					label: 'Description',
					type: 'longtext',
					default:
						'Field-seasons enrolled by the data agent on behalf of their stewards. Each steward confirms enrolment with an acknowledgement.'
				},
				{
					name: 'seasons',
					label: 'Field-seasons',
					type: 'multi',
					required: true,
					options: mine.map((o) => seasonOption(o, ctx)),
					default: mine.filter((o) => !listed.has(o.uri)).map((o) => o.uri),
					help: 'Seasons that name you as a contributor.'
				}
			];
		},
		build: (v, ctx) => {
			const seasons = (v.seasons ?? []) as string[];
			if (!seasons.length) throw new Error('Choose at least one field-season.');
			return {
				op: 'create',
				collection: NS.collection,
				record: clean({
					$type: NS.collection,
					type: 'program',
					title: need(v.title, 'Title'),
					shortDescription: v.shortDescription,
					items: seasons.map((s) => ({ itemIdentifier: ref(ctx.world, s) })),
					createdAt: ctx.now
				})
			};
		},
		say: (v) => `I open the program "${v.title ?? ''}" and list ${(v.seasons ?? []).length} field-season(s) I act for.`
	},
	{
		id: 'add-to-program',
		label: 'Add seasons to the program',
		collection: NS.collection,
		roles: ['agent'],
		intro: 'This replaces the program record. Its CID changes, so earlier consents visibly point at the older version.',
		fields: (ctx, v) => {
			const programs = ctx.world.programs.filter((p) => p.owner === ctx.me.did);
			const p = programs.find((x) => x.uri === v.program) ?? programs[0];
			const eligible = ctx.world.origins.filter(
				(o) =>
					!p?.items.includes(o.uri) &&
					((o.rec.value?.contributors ?? []) as { contributorIdentity?: { identity?: string } }[]).some(
						(c) => c?.contributorIdentity?.identity === ctx.me.did
					)
			);
			return [
				{
					name: 'program',
					label: 'Program',
					type: 'select',
					required: true,
					options: programs.map((x) => ({ value: x.uri, label: x.title })),
					default: programs[0]?.uri
				},
				{
					name: 'seasons',
					label: 'Field-seasons to add',
					type: 'multi',
					required: true,
					options: eligible.map((o) => seasonOption(o, ctx)),
					default: eligible.map((o) => o.uri)
				}
			];
		},
		build: (v, ctx) => {
			const p = ctx.world.programs.find((x) => x.uri === v.program && x.owner === ctx.me.did);
			if (!p) throw new Error('Choose one of your programs.');
			const seasons = (v.seasons ?? []) as string[];
			if (!seasons.length) throw new Error('Choose at least one field-season to add.');
			return {
				op: 'put',
				collection: NS.collection,
				rkey: p.rec.rkey,
				replaces: p.rec.cid,
				record: {
					...p.rec.value,
					items: [...(p.rec.value?.items ?? []), ...seasons.map((s) => ({ itemIdentifier: ref(ctx.world, s) }))]
				}
			};
		},
		say: (v, ctx) =>
			`I add ${(v.seasons ?? []).length} field-season(s) to "${ctx.world.programs.find((p) => p.uri === v.program)?.title ?? 'the program'}".`
	},
	{
		id: 'confirm-enrolment',
		label: 'Confirm enrolment',
		collection: NS.ack,
		roles: ['farm'],
		intro: 'This is your consent. It lives in your repo and names the exact version of the program you agreed to.',
		fields: (ctx, v) => {
			const pending = mySeasons(ctx).filter((o) => o.enrolments.some((e) => !e.ack));
			const o = pending.find((x) => x.uri === v.season) ?? pending[0];
			const programs = o ? o.enrolments.filter((e) => !e.ack).map((e) => e.program) : [];
			return [
				{
					name: 'season',
					label: 'Field-season',
					type: 'select',
					required: true,
					options: pending.map((x) => seasonOption(x, ctx)),
					default: pending[0]?.uri
				},
				{
					name: 'program',
					label: 'Program',
					type: 'select',
					required: true,
					options: programs.map((p) => ({ value: p.uri, label: p.title, hint: `by ${ctx.world.handle(p.owner)}` })),
					default: programs[0]?.uri
				},
				{
					name: 'comment',
					label: 'Comment',
					type: 'longtext',
					default: 'Enrolment confirmed. The data agent may collect and publish records for this field-season on our behalf.'
				}
			];
		},
		build: (v, ctx) => ({
			op: 'create',
			collection: NS.ack,
			record: clean({
				$type: NS.ack,
				subject: ref(ctx.world, v.season),
				context: tref(ctx.world, v.program),
				acknowledged: true,
				comment: v.comment,
				createdAt: ctx.now
			})
		}),
		say: (v, ctx) => {
			const p = ctx.world.programs.find((x) => x.uri === v.program);
			return `I confirm that ${ctx.world.handle(p?.owner)} may act for "${ctx.world.origin(v.season)?.short ?? 'this season'}" under "${p?.title ?? 'the program'}".`;
		}
	},
	{
		id: 'award-exclusivity',
		label: 'Award exclusivity',
		collection: NS.badgeAward,
		roles: ['clearinghouse'],
		intro: 'You have seen the private boundary. The award publishes only the result: no other claim overlaps this field for this period.',
		fields: (ctx, v) => {
			const defs = myDefinitions(ctx);
			const fields = ctx.world.fields.filter((f) => !f.award);
			const f = fields.find((x) => x.uri === v.field) ?? fields[0];
			const season = ctx.world.origins.find((o) => o.field?.uri === f?.uri);
			const y = season?.end ? year(season.end) : year(ctx.now);
			const source = /source\/(\S+)$/.exec(String(f?.rec.value?.sameAs?.[0] ?? ''))?.[1];
			return [
				{
					name: 'badge',
					label: 'Badge',
					type: 'select',
					required: true,
					options: defs.map((d) => ({ value: d.uri, label: String(d.value?.title ?? d.rkey) })),
					default: (defs.find((d) => d.value?.badgeType === 'verification') ?? defs[0])?.uri
				},
				{
					name: 'field',
					label: 'Field',
					type: 'select',
					required: true,
					options: fields.map((x) => ({ value: x.uri, label: x.title, hint: ctx.world.handle(x.owner) })),
					default: fields[0]?.uri
				},
				{ name: 'validFrom', label: 'Valid from', type: 'date', required: true, default: `${y}-01-01` },
				{ name: 'validUntil', label: 'Valid until', type: 'date', required: true, default: `${y}-12-31` },
				{
					name: 'note',
					label: 'Note',
					type: 'longtext',
					default: `Boundary checked against the network and public registries. No overlapping claim found.${source ? ` Source ${source}.` : ''}`
				}
			];
		},
		build: (v, ctx) => ({
			op: 'create',
			collection: NS.badgeAward,
			record: clean({
				$type: NS.badgeAward,
				badge: ref(ctx.world, v.badge),
				subject: tref(ctx.world, v.field),
				validFrom: dayStart(needDay(v.validFrom, 'Valid from')),
				validUntil: dayEnd(needDay(v.validUntil, 'Valid until')),
				note: v.note,
				createdAt: ctx.now
			})
		}),
		say: (v, ctx) =>
			`No other claim overlaps "${ctx.world.fields.find((f) => f.uri === v.field)?.title ?? 'this field'}" from ${v.validFrom} until ${v.validUntil}.`
	},
	{
		id: 'report-conflict',
		label: 'Report a conflict',
		collection: NS.evaluation,
		roles: ['clearinghouse'],
		intro: 'An evaluation on the field. No award is issued, so nothing can be issued for this field until it is resolved.',
		fields: (ctx, v) => {
			const fields = ctx.world.fields.filter((f) => !f.award);
			const f = fields.find((x) => x.uri === v.field) ?? fields[0];
			const season = ctx.world.origins.find((o) => o.field?.uri === f?.uri);
			const y = season?.end ? year(season.end) : year(ctx.now);
			return [
				{
					name: 'field',
					label: 'Field',
					type: 'select',
					required: true,
					options: fields.map((x) => ({ value: x.uri, label: x.title, hint: ctx.world.handle(x.owner) })),
					default: fields[0]?.uri
				},
				{
					name: 'summary',
					label: 'Finding',
					type: 'longtext',
					required: true,
					default: `Conflict. The boundary overlaps an existing exclusive claim on the carbon-intensity attribute for ${y}. No award issued. The claim stays encumbered until the parties resolve it.`
				}
			];
		},
		build: (v, ctx) => ({
			op: 'create',
			collection: NS.evaluation,
			record: {
				$type: NS.evaluation,
				subject: ref(ctx.world, v.field),
				evaluators: [{ did: ctx.me.did }],
				summary: need(v.summary, 'The finding'),
				createdAt: ctx.now
			}
		}),
		say: (v, ctx) =>
			`The boundary of "${ctx.world.fields.find((f) => f.uri === v.field)?.title ?? 'this field'}" overlaps another claim. I am not awarding exclusivity.`
	},
	{
		id: 'declare-harvest',
		label: 'Declare harvest',
		collection: NS.measurement,
		roles: ['farm'],
		intro: 'A measurement about your season: how much grain came off the field, and over which days.',
		fields: (ctx, v) => {
			const open = mySeasons(ctx).filter((o) => !o.harvest);
			const o = open.find((x) => x.uri === v.season) ?? open[0];
			return [
				{
					name: 'season',
					label: 'Field-season',
					type: 'select',
					required: true,
					options: open.map((x) => seasonOption(x, ctx)),
					default: open[0]?.uri
				},
				{ name: 'value', label: 'Harvested quantity', type: 'amount', unit: 'bu', required: true },
				{ name: 'startDate', label: 'Harvest started', type: 'date', required: true, default: day(o?.end) },
				{ name: 'endDate', label: 'Harvest ended', type: 'date', required: true, default: day(o?.end) },
				{ name: 'methodType', label: 'Method', type: 'text', default: 'scale-ticket' },
				{ name: 'comment', label: 'Comment', type: 'longtext', placeholder: 'Acres, yield and where the weights came from.' }
			];
		},
		build: (v, ctx) => {
			const o = ctx.world.origin(v.season);
			if (!o || o.owner !== ctx.me.did) throw new Error('Choose one of your field-seasons.');
			return {
				op: 'create',
				collection: NS.measurement,
				record: clean({
					$type: NS.measurement,
					subjects: [ref(ctx.world, o.uri)],
					metric: METRIC.harvest,
					unit: 'bu',
					value: amount(v.value, 'Harvested quantity'),
					startDate: dayStart(needDay(v.startDate, 'Harvest started')),
					endDate: dayStart(needDay(v.endDate, 'Harvest ended')),
					methodType: v.methodType,
					measurers: [{ did: ctx.me.did }],
					locations: o.cellLoc ? [ref(ctx.world, o.cellLoc.uri)] : [],
					comment: v.comment,
					createdAt: ctx.now
				})
			};
		},
		say: (v, ctx) => `I harvested ${v.value ? fmt(v.value) : '?'} bu from "${ctx.world.origin(v.season)?.short ?? 'this season'}".`
	},
	{
		id: 'ship',
		label: 'Ship',
		collection: NS.transfer,
		roles: ['farm', 'aggregator', 'processor'],
		intro: 'You state what left your custody and which origins travel with it. The receiver confirms in its own repo.',
		fields: (ctx) => [
			{
				name: 'to',
				label: 'Ship to',
				type: 'select',
				required: true,
				options: accountOptions(withRole(ctx, 'aggregator', 'processor', 'brand'), roleLabel),
				default: withRole(ctx, ctx.me.role === 'farm' ? 'aggregator' : ctx.me.role === 'aggregator' ? 'processor' : 'brand')[0]?.did
			},
			{ name: 'commodity', label: 'Commodity', type: 'text', required: true, default: 'corn' },
			{ name: 'quantity', label: 'Quantity shipped', type: 'amount', required: true },
			{ name: 'unit', label: 'Unit', type: 'text', required: true, default: 'bu' },
			{ name: 'eventTime', label: 'When it left', type: 'datetime', required: true, default: ctx.now.slice(0, 16) + ':00Z' },
			{ name: 'custodyModel', label: 'Chain-of-custody model', type: 'select', required: true, options: CUSTODY_MODELS, default: 'massBalance' },
			{
				name: 'allocations',
				label: 'Origins that travel with it',
				type: 'allocations',
				lines: allocationLines(ctx),
				help: 'Nothing stops you allocating more than you hold. The ledger will flag it, and the registry can refuse to witness a retirement.'
			},
			{ name: 'comment', label: 'Comment', type: 'longtext' }
		],
		build: (v, ctx) => {
			const picked = Object.entries((v.allocations ?? {}) as Record<string, string>).filter(([, q]) => String(q ?? '').trim());
			return {
				op: 'create',
				collection: NS.transfer,
				record: clean({
					$type: NS.transfer,
					to: need(v.to, 'The receiver'),
					commodity: need(v.commodity, 'Commodity'),
					quantity: { value: amount(v.quantity, 'Quantity shipped'), unit: need(v.unit, 'Unit') },
					eventTime: need(v.eventTime, 'When it left'),
					custodyModel: need(v.custodyModel, 'Chain-of-custody model'),
					allocations: picked.length ? allocationList(v, ctx, 'Allocations') : [],
					comment: v.comment,
					createdAt: ctx.now
				})
			};
		},
		say: (v, ctx) =>
			`I shipped ${v.quantity ? fmt(v.quantity) : '?'} ${v.unit ?? ''} of ${v.commodity ?? ''} to ${ctx.world.handle(v.to)}, carrying ${saidAllocations(v, ctx)}.`
	},
	...(['confirm-receipt', 'refuse-receipt'] as const).map(
		(id): ActionDef => ({
			id,
			label: id === 'confirm-receipt' ? 'Confirm receipt' : 'Refuse receipt',
			collection: NS.ack,
			roles: ['aggregator', 'processor', 'brand'],
			intro:
				id === 'confirm-receipt'
					? 'Until you confirm, the allocations have left the sender but have not arrived with you.'
					: 'A refusal returns the allocations to the sender in everyone\'s ledger.',
			fields: (ctx, v) => {
				const open = ctx.world.transfers.filter((t) => t.to === ctx.me.did && !t.receipt);
				const t = open.find((x) => x.uri === v.transfer) ?? open[0];
				return [
					{
						name: 'transfer',
						label: 'Shipment',
						type: 'select',
						required: true,
						options: open.map((x) => ({
							value: x.uri,
							label: `${fmt(x.qty)} ${x.unit} of ${x.commodity}`,
							hint: `from ${ctx.world.handle(x.from)}`
						})),
						default: open[0]?.uri
					},
					{
						name: 'comment',
						label: 'Comment',
						type: 'text',
						default: id === 'confirm-receipt' ? (t ? `Received ${fmt(t.qty)} ${t.unit}.` : '') : 'Refused.'
					}
				];
			},
			build: (v, ctx) => ({
				op: 'create',
				collection: NS.ack,
				record: clean({
					$type: NS.ack,
					subject: ref(ctx.world, v.transfer),
					acknowledged: id === 'confirm-receipt',
					comment: v.comment,
					createdAt: ctx.now
				})
			}),
			say: (v, ctx) => {
				const t = ctx.world.transfers.find((x) => x.uri === v.transfer);
				const what = t ? `${fmt(t.qty)} ${t.unit} of ${t.commodity} from ${ctx.world.handle(t.from)}` : 'this shipment';
				return id === 'confirm-receipt' ? `I received ${what}.` : `I did not accept ${what}.`;
			}
		})
	),
	{
		id: 'publish-score',
		label: 'Publish score',
		collection: NS.measurement,
		roles: ['agent'],
		intro: 'A measurement about the season: its carbon intensity, with the method named. The inputs stay private; their hash is public.',
		fields: (ctx) => {
			const open = ctx.world.origins.filter(
				(o) => o.harvest && !o.score && o.enrolments.some((e) => e.program.owner === ctx.me.did && e.ack?.value?.acknowledged === true)
			);
			return [
				{
					name: 'season',
					label: 'Field-season',
					type: 'select',
					required: true,
					options: open.map((o) => seasonOption(o, ctx)),
					default: open[0]?.uri,
					help: 'Seasons whose farm confirmed enrolment in your program and declared a harvest.'
				},
				{ name: 'value', label: 'Carbon intensity', type: 'amount', unit: 'gCO2e/bu', required: true },
				{ name: 'methodType', label: 'Method', type: 'text', required: true, default: 'usda-fd-cic' },
				{ name: 'methodURI', label: 'Method reference', type: 'text', default: USDA_METHOD },
				{
					name: 'evidence',
					label: 'Model inputs',
					type: 'digest',
					help: 'Paste the inputs you ran. They stay in this browser. Only their SHA-256 digest is published.'
				},
				{ name: 'comment', label: 'Comment', type: 'longtext', placeholder: 'Model version, county, practices entered, baseline.' }
			];
		},
		build: (v, ctx) => {
			const o = ctx.world.origin(v.season);
			if (!o) throw new Error('Choose a field-season.');
			return {
				op: 'create',
				collection: NS.measurement,
				record: clean({
					$type: NS.measurement,
					subjects: [ref(ctx.world, o.uri)],
					metric: METRIC.score,
					unit: 'gCO2e/bu',
					value: amount(v.value, 'Carbon intensity'),
					startDate: o.start,
					endDate: o.end,
					methodType: need(v.methodType, 'Method'),
					methodURI: v.methodURI,
					evidenceURI: v.evidence?.digest ? [`ni://${ctx.me.handle}/sha-256;${v.evidence.digest}`] : [],
					measurers: [{ did: ctx.me.did }],
					comment: v.comment,
					createdAt: ctx.now
				})
			};
		},
		say: (v, ctx) =>
			`The carbon intensity of "${ctx.world.origin(v.season)?.short ?? 'this season'}" is ${v.value ? fmt(v.value) : '?'} gCO2e/bu, by ${v.methodType ?? 'the named method'}.`
	},
	{
		id: 'verify',
		label: 'Verify',
		collection: NS.evaluation,
		roles: ['verifier'],
		intro: 'Your statement points at the exact versions of the two measurements. If either changes later, the seal shows as broken.',
		fields: (ctx) => {
			const open = ctx.world.origins.filter((o) => o.harvest && o.score && !o.verification);
			return [
				{
					name: 'season',
					label: 'Field-season',
					type: 'select',
					required: true,
					options: open.map((o) => seasonOption(o, ctx)),
					default: open[0]?.uri
				},
				{
					name: 'conforms',
					label: 'Opinion',
					type: 'select',
					required: true,
					options: [
						{ value: '1', label: 'Conforms' },
						{ value: '0', label: 'Does not conform' }
					],
					default: '1'
				},
				{
					name: 'summary',
					label: 'Statement',
					type: 'longtext',
					required: true,
					default:
						'Reasonable assurance. The harvested quantity and the carbon-intensity score for this field-season conform to USDA FD-CIC v1.2. This statement covers exactly the two measurement versions referenced here.'
				}
			];
		},
		build: (v, ctx) => {
			const o = ctx.world.origin(v.season);
			if (!o?.harvest || !o.score) throw new Error('This field-season needs both a harvest and a score before it can be verified.');
			return {
				op: 'create',
				collection: NS.evaluation,
				record: {
					$type: NS.evaluation,
					subject: ref(ctx.world, o.uri),
					evaluators: [{ did: ctx.me.did }],
					measurements: [ref(ctx.world, o.harvest.uri), ref(ctx.world, o.score.uri)],
					summary: need(v.summary, 'The statement'),
					score: { min: '0', max: '1', value: v.conforms === '0' ? '0' : '1' },
					createdAt: ctx.now
				}
			};
		},
		say: (v, ctx) =>
			`I checked the harvest and the score of "${ctx.world.origin(v.season)?.short ?? 'this season'}". They ${v.conforms === '0' ? 'do not conform' : 'conform'}. My statement covers exactly these two versions.`
	},
	{
		id: 'issue',
		label: 'Issue',
		collection: NS.issuance,
		roles: ['registry'],
		intro: 'You witness that a verified quantity exists for this origin. The issuance seals the score, the verification and the exclusivity award.',
		fields: (ctx, v) => {
			const open = ctx.world.origins.filter((o) => o.verification && o.field?.award && o.score && !o.issuance);
			const o = open.find((x) => x.uri === v.season) ?? open[0];
			const a = o?.field?.award;
			const y = a?.validFrom ? year(a.validFrom) : year(ctx.now);
			const n = ctx.world.of(NS.issuance).filter((i) => i.did === ctx.me.did).length + 1;
			return [
				{
					name: 'season',
					label: 'Origin',
					type: 'select',
					required: true,
					options: open.map((x) => seasonOption(x, ctx)),
					default: open[0]?.uri
				},
				{ name: 'quantity', label: 'Quantity', type: 'amount', unit: o?.unit ?? 'bu', required: true, default: o ? String(o.harvested) : '' },
				{ name: 'startDate', label: 'Period start', type: 'date', required: true, default: day(a?.validFrom) || `${y}-01-01` },
				{ name: 'endDate', label: 'Period end', type: 'date', required: true, default: day(a?.validUntil) || `${y}-12-31` },
				{ name: 'serial', label: 'Serial', type: 'text', required: true, default: `DEMO-${y}-${String(n).padStart(6, '0')}` },
				{
					name: 'comment',
					label: 'Comment',
					type: 'longtext',
					default: 'Completeness review passed. The registry did not review the methodology.'
				}
			];
		},
		build: (v, ctx) => {
			const o = ctx.world.origin(v.season);
			if (!o?.verification || !o.score) throw new Error('This origin has no verification to seal.');
			if (!o.field?.award) throw new Error('This origin has no exclusivity award. Without one, two parties could be issued the same field.');
			return {
				op: 'create',
				collection: NS.issuance,
				record: clean({
					$type: NS.issuance,
					subject: ref(ctx.world, o.uri),
					quantity: { value: amount(v.quantity, 'Quantity'), unit: o.unit },
					attribute: ref(ctx.world, o.score.uri),
					verification: ref(ctx.world, o.verification.uri),
					exclusivity: ref(ctx.world, o.field.award.uri),
					startDate: dayStart(needDay(v.startDate, 'Period start')),
					endDate: dayEnd(needDay(v.endDate, 'Period end')),
					serial: need(v.serial, 'Serial'),
					comment: v.comment,
					createdAt: ctx.now
				})
			};
		},
		say: (v, ctx) => {
			const o = ctx.world.origin(v.season);
			return `${v.quantity ? fmt(v.quantity) : '?'} ${o?.unit ?? 'bu'} of verified attribute exist for "${o?.short ?? 'this origin'}". Serial ${v.serial ?? '?'}.`;
		}
	},
	{
		id: 'record-run',
		label: 'Record a run',
		collection: NS.transformation,
		roles: ['processor'],
		intro: 'You state what went in, with its origins, and what came out.',
		fields: (ctx) => [
			{ name: 'process', label: 'Process', type: 'text', required: true, default: 'wet milling: ethanol' },
			{ name: 'inputs', label: 'Origins that went in', type: 'allocations', required: true, lines: allocationLines(ctx) },
			{ name: 'inputCommodity', label: 'Input commodity', type: 'text', default: 'corn' },
			{ name: 'outputCommodity', label: 'Output commodity', type: 'text', required: true, default: 'ethanol' },
			{ name: 'outputQuantity', label: 'Output quantity', type: 'amount', required: true },
			{ name: 'outputUnit', label: 'Output unit', type: 'text', required: true, default: 'gal' },
			{ name: 'startDate', label: 'Run started', type: 'date', required: true, default: day(ctx.now) },
			{ name: 'endDate', label: 'Run ended', type: 'date', required: true, default: day(ctx.now) },
			{ name: 'comment', label: 'Comment', type: 'longtext' }
		],
		build: (v, ctx) => {
			const inputs = allocationList({ allocations: v.inputs }, ctx, 'Inputs');
			const total = inputs.reduce((s, i) => s + Number(i.quantity.value), 0);
			return {
				op: 'create',
				collection: NS.transformation,
				record: clean({
					$type: NS.transformation,
					process: need(v.process, 'Process'),
					inputs,
					inputCommodity: v.inputCommodity,
					inputQuantity: { value: String(total), unit: inputs[0].quantity.unit },
					outputs: [
						{
							commodity: need(v.outputCommodity, 'Output commodity'),
							quantity: { value: amount(v.outputQuantity, 'Output quantity'), unit: need(v.outputUnit, 'Output unit') }
						}
					],
					startDate: dayStart(needDay(v.startDate, 'Run started')),
					endDate: dayStart(needDay(v.endDate, 'Run ended')),
					comment: v.comment,
					createdAt: ctx.now
				})
			};
		},
		say: (v, ctx) =>
			`I turned ${saidAllocations({ allocations: v.inputs }, ctx)} into ${v.outputQuantity ? fmt(v.outputQuantity) : '?'} ${v.outputUnit ?? ''} of ${v.outputCommodity ?? ''}.`
	},
	{
		id: 'retire',
		label: 'Retire',
		collection: NS.retirement,
		roles: ['processor', 'brand'],
		intro: 'You use up allocations under one named rulebook. It takes effect only when the registry that issued the origin witnesses it.',
		fields: (ctx) => {
			const y = year(ctx.now);
			const basis: Option[] = [
				...ctx.world.runs.filter((r) => r.by === ctx.me.did).map((r) => ({ value: r.uri, label: `Run: ${r.process}` })),
				...ctx.world.transfers
					.filter((t) => t.to === ctx.me.did)
					.map((t) => ({ value: t.uri, label: `Shipment: ${fmt(t.qty)} ${t.unit} of ${t.commodity}`, hint: `from ${ctx.world.handle(t.from)}` }))
			];
			return [
				{ name: 'regime', label: 'Rulebook', type: 'select', required: true, options: REGIMES, default: ctx.me.role === 'brand' ? 'ghgp-scope3' : 'us-45z' },
				{ name: 'allocations', label: 'Origins to use up', type: 'allocations', required: true, lines: allocationLines(ctx) },
				{ name: 'startDate', label: 'Period start', type: 'date', required: true, default: `${y}-01-01` },
				{ name: 'endDate', label: 'Period end', type: 'date', required: true, default: `${y}-12-31` },
				{ name: 'basis', label: 'Based on', type: 'select', options: basis, default: basis[0]?.value },
				{ name: 'statement', label: 'Claim statement', type: 'longtext' }
			];
		},
		build: (v, ctx) => ({
			op: 'create',
			collection: NS.retirement,
			record: clean({
				$type: NS.retirement,
				regime: need(v.regime, 'Rulebook'),
				allocations: allocationList(v, ctx, 'Allocations'),
				startDate: dayStart(needDay(v.startDate, 'Period start')),
				endDate: dayEnd(needDay(v.endDate, 'Period end')),
				basis: v.basis ? ref(ctx.world, v.basis) : undefined,
				statement: v.statement,
				createdAt: ctx.now
			})
		}),
		say: (v, ctx) => `I use up ${saidAllocations(v, ctx)} under ${v.regime ?? '?'}. Nobody may claim these again.`
	},
	...(['witness-retirement', 'reject-retirement'] as const).map(
		(id): ActionDef => ({
			id,
			label: id === 'witness-retirement' ? 'Witness retirement' : 'Reject retirement',
			collection: NS.ack,
			roles: ['registry'],
			intro:
				id === 'witness-retirement'
					? 'Your acknowledgement is what makes the retirement count. Before signing, check what is still outstanding.'
					: 'A refusal is public and permanent. The retirement record stays, marked as rejected by you.',
			fields: (ctx, v) => {
				const open = ctx.world.retirements.filter((r) =>
					r.lines.some((l) => l.status === 'pending' && ctx.world.origin(l.origin)?.issuance?.did === ctx.me.did)
				);
				const r = open.find((x) => x.uri === v.retirement) ?? open[0];
				const line = r?.lines[0];
				const o = ctx.world.origin(line?.origin);
				const def =
					id === 'witness-retirement'
						? line
							? `Retired. ${fmt(line.qty)} ${o?.unit ?? 'bu'} of this origin are now used up.`
							: ''
						: o
							? `Rejected. ${o.outstanding <= 0 ? `${o.short}'s ${fmt(o.issued)} ${o.unit} are already used up. Nothing is left to retire.` : `Only ${fmt(o.outstanding)} ${o.unit} of ${o.short} are outstanding.`}`
							: 'Rejected.';
				return [
					{
						name: 'retirement',
						label: 'Retirement',
						type: 'select',
						required: true,
						options: open.map((x) => ({
							value: x.uri,
							label: x.lines.map((l) => `${fmt(l.qty)} of ${ctx.world.origin(l.origin)?.short ?? 'an origin'}`).join(', '),
							hint: `by ${ctx.world.handle(x.by)} under ${x.regime}`
						})),
						default: open[0]?.uri
					},
					{ name: 'comment', label: 'Comment', type: 'longtext', default: def }
				];
			},
			build: (v, ctx) => ({
				op: 'create',
				collection: NS.ack,
				record: clean({
					$type: NS.ack,
					subject: ref(ctx.world, v.retirement),
					acknowledged: id === 'witness-retirement',
					comment: v.comment,
					createdAt: ctx.now
				})
			}),
			say: (v, ctx) => {
				const r = ctx.world.retirements.find((x) => x.uri === v.retirement);
				const what = r
					? `${r.lines.map((l) => `${fmt(l.qty)} of ${ctx.world.origin(l.origin)?.short ?? 'an origin'}`).join(', ')} by ${ctx.world.handle(r.by)}`
					: 'this retirement';
				return id === 'witness-retirement'
					? `I witness the retirement of ${what}. That quantity is used up.`
					: `I refuse to witness the retirement of ${what}.`;
			}
		})
	)
];

export const ACTION_BY_ID = new Map(ACTIONS.map((a) => [a.id, a]));

export function actionsFor(role: RoleId | undefined): ActionDef[] {
	return role ? ACTIONS.filter((a) => a.roles.includes(role)) : [];
}

/** The collections a user type may sign. The server enforces this list. */
export function collectionsFor(role: RoleId | undefined): string[] {
	return [...new Set(actionsFor(role).map((a) => a.collection))];
}

/** Fill in every default so a form opens ready to review. */
export function withDefaults(action: ActionDef, ctx: Ctx, given: Values): Values {
	let v: Values = { ...given };
	// Two passes: some defaults depend on values another default supplies.
	for (let pass = 0; pass < 2; pass++) {
		for (const f of action.fields(ctx, v)) {
			if (v[f.name] === undefined && f.default !== undefined) v = { ...v, [f.name]: f.default };
		}
	}
	return v;
}

export function rkeyOf(uri: string): string {
	return parseAtUri(uri)?.rkey ?? '';
}
