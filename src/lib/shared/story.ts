// Plain words for any record: what kind of statement it is in this trade, and
// what it says. The exact record is always one step away; this is the story level.

import type { RecordRow } from './types.ts';
import type { World } from './world.ts';
import { METRIC, NS, shortType } from './nsid.ts';
import { parseNi } from './world.ts';

const fmt = (n: unknown) => {
	const x = Number(n);
	return Number.isFinite(x) ? x.toLocaleString('en-US') : String(n ?? '?');
};
const day = (s: unknown) => (typeof s === 'string' ? s.slice(0, 10) : '?');

/** The word this trade uses for the record, such as "Verification statement". */
export function domainTerm(row: { collection: string; value?: unknown }, world?: World): string {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const v = (row.value ?? {}) as any;
	switch (row.collection) {
		case NS.feature:
			return 'Field';
		case NS.location:
			return v.locationType === 'h3' ? 'Public location' : parseNi(v.location?.uri) ? 'Sealed boundary' : 'Location';
		case NS.activity:
			return 'Field-season';
		case NS.collection:
			return v.type === 'program' ? 'Program' : 'Collection';
		case NS.measurement:
			return v.metric === METRIC.harvest ? 'Harvested quantity' : v.metric === METRIC.score ? 'Carbon-intensity score' : 'Measurement';
		case NS.evaluation: {
			const subject = world?.byUri.get(v.subject?.uri);
			if (subject?.collection === NS.feature) return 'Conflict report';
			if (subject?.collection === NS.activity || Array.isArray(v.measurements)) return 'Verification statement';
			return 'Evaluation';
		}
		case NS.ack: {
			const subject = world?.byUri.get(v.subject?.uri);
			const yes = v.acknowledged !== false;
			if (subject?.collection === NS.transfer) return yes ? 'Receipt' : 'Refused receipt';
			if (subject?.collection === NS.retirement) return yes ? 'Witness' : 'Rejection';
			if (subject?.collection === NS.activity) return yes ? 'Enrolment consent' : 'Enrolment refused';
			return yes ? 'Acknowledgement' : 'Refusal';
		}
		case NS.badgeDef:
			return 'Badge definition';
		case NS.badgeAward:
			return v.subject?.did ? 'Accreditation' : v.subject?.uri ? 'Exclusivity award' : 'Badge award';
		case NS.badgeResponse:
			return 'Award response';
		case NS.issuance:
			return 'Issuance';
		case NS.transfer:
			return 'Shipment';
		case NS.transformation:
			return 'Processing run';
		case NS.retirement:
			return 'Retirement';
		default:
			return shortType(row.collection);
	}
}

/** One or two plain sentences: what the signer is saying. */
export function say(row: RecordRow, world: World): string {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const v = (row.value ?? {}) as any;
	const who = world.handle(row.did);
	const title = (uri: unknown) => {
		const r = typeof uri === 'string' ? world.byUri.get(uri) : undefined;
		if (!r) return 'a record that is not on the network';
		return String(r.value?.title ?? r.value?.name ?? domainTerm(r, world)).split(':')[0];
	};
	const allocs = (list: unknown) =>
		(Array.isArray(list) ? list : [])
			.map((a) => `${fmt(a?.quantity?.value)} ${a?.quantity?.unit ?? ''} of ${title(a?.origin?.uri)}`)
			.join(' and ');

	switch (row.collection) {
		case NS.feature:
			return `${who} stewards "${v.title}". It cites ${(v.locations ?? []).length} location record(s).`;
		case NS.location: {
			if (v.locationType === 'h3') return `Somewhere inside H3 cell ${v.location?.string}. The exact boundary is not published.`;
			const ni = parseNi(v.location?.uri);
			if (ni) return `The exact boundary has SHA-256 digest ${ni.digest.slice(0, 10)}… and ${ni.authority.split('.')[0]} holds the document. Only the hash is public.`;
			return `A ${v.locationType} location.`;
		}
		case NS.activity:
			return `${who} grew "${v.title}" from ${day(v.startDate)} to ${day(v.endDate)}.`;
		case NS.collection:
			return `${who} lists ${(v.items ?? []).length} field-season(s) in "${v.title}". Listing is not consent.`;
		case NS.measurement: {
			const subject = title(v.subjects?.[0]?.uri);
			if (v.metric === METRIC.harvest) return `${who} harvested ${fmt(v.value)} ${v.unit} from ${subject}, ${day(v.startDate)} to ${day(v.endDate)}.`;
			if (v.metric === METRIC.score)
				return `${who} scores ${subject} at ${fmt(v.value)} ${v.unit}, by ${v.methodType ?? 'an unnamed method'}.`;
			return `${who} measured ${v.metric}: ${v.value} ${v.unit} for ${subject}.`;
		}
		case NS.evaluation: {
			const subject = world.byUri.get(v.subject?.uri);
			if (subject?.collection === NS.feature) return `${who} finds a conflict on ${title(v.subject?.uri)} and awards nothing.`;
			const n = (v.measurements ?? []).length;
			return `${who} gives its opinion on ${title(v.subject?.uri)} and seals ${n} measurement version(s).`;
		}
		case NS.ack: {
			const subject = world.byUri.get(v.subject?.uri);
			const yes = v.acknowledged !== false;
			if (subject?.collection === NS.transfer) {
				const s = subject.value ?? {};
				return `${who} ${yes ? 'received' : 'refused'} ${fmt(s.quantity?.value)} ${s.quantity?.unit ?? ''} of ${s.commodity ?? 'goods'} from ${world.handle(subject.did)}.`;
			}
			if (subject?.collection === NS.retirement)
				return `${who} ${yes ? 'witnesses' : 'refuses to witness'} the retirement of ${allocs(subject.value?.allocations)} by ${world.handle(subject.did)}.`;
			if (subject?.collection === NS.activity)
				return `${who} ${yes ? 'consents' : 'does not consent'} to "${title(v.context?.uri)}" acting for ${title(v.subject?.uri)}.`;
			return `${who} ${yes ? 'acknowledges' : 'refuses'} ${title(v.subject?.uri)}.`;
		}
		case NS.badgeDef:
			return `${who} defines the badge "${v.title}" (${v.badgeType}). Awards will point at this definition.`;
		case NS.badgeAward: {
			const to = v.subject?.did ? world.handle(v.subject.did) : title(v.subject?.uri);
			return `${who} awards "${title(v.badge?.uri)}" to ${to}, valid ${day(v.validFrom)} to ${day(v.validUntil)}.`;
		}
		case NS.badgeResponse:
			return `${who} ${v.response} the award from ${world.handle(world.byUri.get(v.badgeAward?.uri)?.did)}.`;
		case NS.issuance:
			return `${who} witnesses that ${fmt(v.quantity?.value)} ${v.quantity?.unit} of verified attribute exist for ${title(v.subject?.uri)}. Serial ${v.serial ?? 'none'}.`;
		case NS.transfer:
			return `${who} shipped ${fmt(v.quantity?.value)} ${v.quantity?.unit} of ${v.commodity} to ${world.handle(v.to)}${(v.allocations ?? []).length ? `, carrying ${allocs(v.allocations)}` : ''}.`;
		case NS.transformation:
			return `${who} turned ${allocs(v.inputs)} into ${(v.outputs ?? []).map((o: { commodity?: string; quantity?: { value?: string; unit?: string } }) => `${fmt(o?.quantity?.value)} ${o?.quantity?.unit} of ${o?.commodity}`).join(' and ')}.`;
		case NS.retirement:
			return `${who} uses up ${allocs(v.allocations)} under ${v.regime}. It counts once the registry witnesses it.`;
		default:
			return `${who} published a ${row.collection} record.`;
	}
}

/** A short label for lists: the most telling field of the record. */
export function headline(row: RecordRow, world: World): string {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const v = (row.value ?? {}) as any;
	const title = (uri: unknown) => {
		const r = typeof uri === 'string' ? world.byUri.get(uri) : undefined;
		return r ? String(r.value?.title ?? r.value?.name ?? domainTerm(r, world)).split(':')[0] : '?';
	};
	switch (row.collection) {
		case NS.feature:
		case NS.activity:
		case NS.collection:
		case NS.badgeDef:
			return String(v.title ?? row.rkey);
		case NS.location:
			return String(v.name ?? v.location?.string ?? row.rkey);
		case NS.measurement:
			return `${fmt(v.value)} ${v.unit ?? ''}, ${title(v.subjects?.[0]?.uri)}`;
		case NS.evaluation:
		case NS.ack:
			return title(v.subject?.uri);
		case NS.badgeAward:
			return `${title(v.badge?.uri)} to ${v.subject?.did ? world.handle(v.subject.did) : title(v.subject?.uri)}`;
		case NS.badgeResponse:
			return `${v.response}`;
		case NS.issuance:
			return `${fmt(v.quantity?.value)} ${v.quantity?.unit ?? ''}, ${title(v.subject?.uri)}`;
		case NS.transfer:
			return `${fmt(v.quantity?.value)} ${v.quantity?.unit ?? ''} of ${v.commodity} to ${world.handle(v.to)}`;
		case NS.transformation:
			return String(v.process ?? row.rkey);
		case NS.retirement:
			return `${v.regime}: ${(v.allocations ?? []).map((a: { origin?: { uri?: string } }) => title(a?.origin?.uri)).join(', ')}`;
		default:
			return row.rkey;
	}
}
