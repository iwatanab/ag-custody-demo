// Derived state. Everything here is a pure function of the records on the
// network: nothing is stored, so any viewer can recompute it and get the same
// answer. The ledger, the task lists and the apps all read from this.

import type { Account, RecordRow } from './types.ts';
import { METRIC, NS } from './nsid.ts';

export interface Seal {
	from: string;
	path: string;
	to: string;
	cid: string;
	/** intact: the target still has this CID. broken: it changed. missing: it is not on the network. */
	state: 'intact' | 'broken' | 'missing';
	currentCid?: string;
}

export interface FieldInfo {
	uri: string;
	rec: RecordRow;
	title: string;
	owner: string;
	cell: string | null;
	cellLoc?: RecordRow;
	boundary?: { loc: RecordRow; uri: string; authority: string; digest: string };
	award?: AwardInfo;
	conflict?: RecordRow;
}

export interface AwardInfo {
	uri: string;
	rec: RecordRow;
	by: string;
	def?: RecordRow;
	title: string;
	subjectDid?: string;
	subjectUri?: string;
	validFrom?: string;
	validUntil?: string;
	/** True when today falls inside the validity window. */
	valid: boolean;
	response?: RecordRow;
}

export interface ProgramInfo {
	uri: string;
	rec: RecordRow;
	owner: string;
	title: string;
	items: string[];
}

export interface RetLine {
	rec: RecordRow;
	by: string;
	origin: string;
	regime: string;
	qty: number;
	status: 'pending' | 'witnessed' | 'rejected';
	witness?: RecordRow;
	comment?: string;
}

export type OriginStatus = 'unregistered' | 'encumbered' | 'registered' | 'verified' | 'issued' | 'retired';

export interface OriginInfo {
	uri: string;
	rec: RecordRow;
	title: string;
	short: string;
	owner: string;
	start?: string;
	end?: string;
	cell: string | null;
	cellLoc?: RecordRow;
	field?: FieldInfo;
	enrolments: { program: ProgramInfo; ack?: RecordRow }[];
	harvest?: RecordRow;
	score?: RecordRow;
	verification?: RecordRow;
	accreditation?: AwardInfo;
	verificationBroken: Seal[];
	issuance?: RecordRow;
	issuanceBroken: Seal[];
	unit: string;
	harvested: number;
	issued: number;
	retired: number;
	outstanding: number;
	retirements: RetLine[];
	status: OriginStatus;
}

export interface AllocLine {
	origin: string;
	qty: number;
	unit: string;
}

export interface TransferInfo {
	uri: string;
	rec: RecordRow;
	from: string;
	to: string;
	commodity: string;
	qty: number;
	unit: string;
	allocations: AllocLine[];
	receipt?: RecordRow;
	state: 'sent' | 'received' | 'refused';
}

export interface RunInfo {
	uri: string;
	rec: RecordRow;
	by: string;
	process: string;
	inputs: AllocLine[];
	outputs: { commodity: string; qty: number; unit: string }[];
}

export interface RetirementInfo {
	uri: string;
	rec: RecordRow;
	by: string;
	regime: string;
	lines: RetLine[];
}

export interface Balance {
	did: string;
	origin: string;
	inbound: number;
	outbound: number;
	retired: number;
	balance: number;
	unit: string;
}

export type FlagKind =
	| 'collision'
	| 'conflict'
	| 'over-allocation'
	| 'rejected'
	| 'broken-seal'
	| 'unaccredited'
	| 'over-retired';

export interface Flag {
	kind: FlagKind;
	title: string;
	text: string;
	uris: string[];
}

export interface World {
	now: string;
	rows: RecordRow[];
	byUri: Map<string, RecordRow>;
	accounts: Account[];
	fields: FieldInfo[];
	origins: OriginInfo[];
	programs: ProgramInfo[];
	definitions: RecordRow[];
	awards: AwardInfo[];
	transfers: TransferInfo[];
	runs: RunInfo[];
	retirements: RetirementInfo[];
	balances: Balance[];
	flags: Flag[];
	handle: (did: string | undefined) => string;
	of: (collection: string) => RecordRow[];
	origin: (uri: string | undefined) => OriginInfo | undefined;
	balance: (did: string, origin: string) => number;
	acks: (subjectUri: string) => RecordRow[];
	ackBy: (subjectUri: string, did: string) => RecordRow | undefined;
}

const num = (s: unknown): number => {
	const n = Number(s);
	return Number.isFinite(n) ? n : 0;
};

/** The newest record of a list. TIDs sort by time, so the highest rkey wins. */
function latest<T extends { rkey: string }>(list: T[]): T | undefined {
	let best: T | undefined;
	for (const r of list) if (!best || r.rkey > best.rkey) best = r;
	return best;
}

export function shortHandle(handle: string): string {
	return handle.split('.')[0];
}

export function shortDid(did: string): string {
	return did.length > 22 ? `${did.slice(0, 12)}…${did.slice(-4)}` : did;
}

/** Every strong reference inside a record, with the state of the thing it points at. */
export function sealsOf(row: RecordRow, byUri: Map<string, RecordRow>): Seal[] {
	const out: Seal[] = [];
	const walk = (v: unknown, path: string) => {
		if (Array.isArray(v)) {
			v.forEach((x, i) => walk(x, `${path}[${i}]`));
		} else if (v && typeof v === 'object') {
			const o = v as Record<string, unknown>;
			if (typeof o.uri === 'string' && o.uri.startsWith('at://') && typeof o.cid === 'string') {
				const target = byUri.get(o.uri);
				out.push({
					from: row.uri,
					path,
					to: o.uri,
					cid: o.cid,
					state: !target ? 'missing' : target.cid === o.cid ? 'intact' : 'broken',
					currentCid: target?.cid
				});
				return;
			}
			for (const [k, x] of Object.entries(o)) walk(x, path ? `${path}.${k}` : k);
		}
	};
	walk(row.value, '');
	return out;
}

export interface Mention {
	path: string;
	kind: 'did' | 'uri';
	value: string;
}

/** DIDs and plain URIs a record names, other than its strong references. */
export function mentionsOf(row: RecordRow): Mention[] {
	const out: Mention[] = [];
	const walk = (v: unknown, path: string) => {
		if (typeof v === 'string') {
			if (/^did:[a-z]+:/.test(v)) out.push({ path, kind: 'did', value: v });
			else if (/^(at|ni|tag|https?):/.test(v) && path !== '$type') out.push({ path, kind: 'uri', value: v });
		} else if (Array.isArray(v)) {
			v.forEach((x, i) => walk(x, `${path}[${i}]`));
		} else if (v && typeof v === 'object') {
			const o = v as Record<string, unknown>;
			if (typeof o.uri === 'string' && o.uri.startsWith('at://') && typeof o.cid === 'string') return;
			for (const [k, x] of Object.entries(o)) walk(x, path ? `${path}.${k}` : k);
		}
	};
	walk(row.value, '');
	return out;
}

export function parseNi(uri: unknown): { authority: string; digest: string } | null {
	if (typeof uri !== 'string') return null;
	const m = /^ni:\/\/([^/]*)\/sha-256;([A-Za-z0-9_-]+)$/.exec(uri);
	return m ? { authority: m[1], digest: m[2] } : null;
}

function allocLines(list: unknown): AllocLine[] {
	if (!Array.isArray(list)) return [];
	return list
		.filter((a) => a && typeof a === 'object' && a.origin?.uri)
		.map((a) => ({ origin: a.origin.uri as string, qty: num(a.quantity?.value), unit: String(a.quantity?.unit ?? '') }));
}

const overlaps = (aStart?: string, aEnd?: string, bStart?: string, bEnd?: string) =>
	!!aStart && !!aEnd && !!bStart && !!bEnd && aStart <= bEnd && bStart <= aEnd;

export function deriveWorld(rows: RecordRow[], accounts: Account[], now: string): World {
	const byUri = new Map<string, RecordRow>();
	const byCollection = new Map<string, RecordRow[]>();
	for (const r of rows) {
		byUri.set(r.uri, r);
		const list = byCollection.get(r.collection);
		if (list) list.push(r);
		else byCollection.set(r.collection, [r]);
	}
	for (const list of byCollection.values()) list.sort((a, b) => (a.rkey < b.rkey ? -1 : a.rkey > b.rkey ? 1 : 0));
	const of = (c: string) => byCollection.get(c) ?? [];

	const handles = new Map(accounts.map((a) => [a.did, a.handle]));
	const handle = (did: string | undefined) => {
		if (!did) return 'unknown';
		const h = handles.get(did);
		return h ? shortHandle(h) : shortDid(did);
	};

	const acksBySubject = new Map<string, RecordRow[]>();
	for (const a of of(NS.ack)) {
		const s = a.value?.subject?.uri;
		if (typeof s !== 'string') continue;
		const list = acksBySubject.get(s);
		if (list) list.push(a);
		else acksBySubject.set(s, [a]);
	}
	const acks = (uri: string) => acksBySubject.get(uri) ?? [];
	const ackBy = (uri: string, did: string) => latest(acks(uri).filter((a) => a.did === did));

	// Standing facts.
	const definitions = of(NS.badgeDef);
	const responses = of(NS.badgeResponse);
	const awards: AwardInfo[] = of(NS.badgeAward).map((rec) => {
		const v = rec.value ?? {};
		const def = byUri.get(v.badge?.uri);
		const subjectDid = typeof v.subject?.did === 'string' ? (v.subject.did as string) : undefined;
		const subjectUri = typeof v.subject?.uri === 'string' ? (v.subject.uri as string) : undefined;
		const valid = (!v.validFrom || v.validFrom <= now) && (!v.validUntil || v.validUntil >= now);
		const response = subjectDid
			? latest(responses.filter((r) => r.did === subjectDid && r.value?.badgeAward?.uri === rec.uri))
			: undefined;
		return {
			uri: rec.uri,
			rec,
			by: rec.did,
			def,
			title: String(def?.value?.title ?? 'Badge'),
			subjectDid,
			subjectUri,
			validFrom: v.validFrom,
			validUntil: v.validUntil,
			valid,
			response
		};
	});

	// Things and places.
	const evaluations = of(NS.evaluation);
	const fields: FieldInfo[] = of(NS.feature).map((rec) => {
		const locs = ((rec.value?.locations ?? []) as { uri?: string }[])
			.map((l) => (l?.uri ? byUri.get(l.uri) : undefined))
			.filter((l): l is RecordRow => !!l);
		const cellLoc = locs.find((l) => l.value?.locationType === 'h3');
		const boundaryLoc = locs.find((l) => parseNi(l.value?.location?.uri));
		const ni = boundaryLoc ? parseNi(boundaryLoc.value.location.uri) : null;
		return {
			uri: rec.uri,
			rec,
			title: String(rec.value?.title ?? rec.rkey),
			owner: rec.did,
			cell: cellLoc ? String(cellLoc.value.location?.string ?? '') : null,
			cellLoc,
			boundary:
				boundaryLoc && ni
					? { loc: boundaryLoc, uri: boundaryLoc.value.location.uri, authority: ni.authority, digest: ni.digest }
					: undefined,
			award: latest(awards.filter((a) => a.subjectUri === rec.uri).map((a) => ({ ...a, rkey: a.rec.rkey }))),
			conflict: latest(evaluations.filter((e) => e.value?.subject?.uri === rec.uri))
		};
	});

	const programs: ProgramInfo[] = of(NS.collection)
		.filter((rec) => rec.value?.type === 'program')
		.map((rec) => ({
			uri: rec.uri,
			rec,
			owner: rec.did,
			title: String(rec.value?.title ?? 'Program'),
			items: ((rec.value?.items ?? []) as { itemIdentifier?: { uri?: string } }[])
				.map((i) => i?.itemIdentifier?.uri)
				.filter((u): u is string => typeof u === 'string')
		}));

	// Origins: one per field-season.
	const measurements = of(NS.measurement);
	const issuances = of(NS.issuance);
	const hasSubject = (m: RecordRow, uri: string) =>
		((m.value?.subjects ?? []) as { uri?: string }[]).some((s) => s?.uri === uri);

	const origins: OriginInfo[] = of(NS.activity).map((rec) => {
		const v = rec.value ?? {};
		const locUri: string | undefined = v.locations?.[0]?.uri;
		const loc = locUri ? byUri.get(locUri) : undefined;
		const cell = loc && loc.value?.locationType === 'h3' ? String(loc.value.location?.string ?? '') : null;
		const field = fields.find(
			(f) => f.owner === rec.did && ((f.rec.value?.locations ?? []) as { uri?: string }[]).some((l) => l?.uri === locUri)
		);
		const verification = latest(evaluations.filter((e) => e.value?.subject?.uri === rec.uri));
		const issuance = latest(issuances.filter((i) => i.value?.subject?.uri === rec.uri));
		const harvest = latest(
			measurements.filter((m) => m.did === rec.did && m.value?.metric === METRIC.harvest && hasSubject(m, rec.uri))
		);
		const title = String(v.title ?? rec.rkey);
		return {
			uri: rec.uri,
			rec,
			title,
			short: title.split(':')[0],
			owner: rec.did,
			start: v.startDate,
			end: v.endDate,
			cell,
			cellLoc: loc,
			field,
			enrolments: programs
				.filter((p) => p.items.includes(rec.uri))
				.map((program) => ({
					program,
					ack: latest(acks(rec.uri).filter((a) => a.did === rec.did && a.value?.context?.uri === program.uri))
				})),
			harvest,
			score: latest(measurements.filter((m) => m.value?.metric === METRIC.score && hasSubject(m, rec.uri))),
			verification,
			accreditation: verification
				? awards.find((a) => a.subjectDid === verification.did && a.valid)
				: undefined,
			verificationBroken: verification
				? sealsOf(verification, byUri).filter((s) => s.path.startsWith('measurements') && s.state !== 'intact')
				: [],
			issuance,
			issuanceBroken: issuance ? sealsOf(issuance, byUri).filter((s) => s.state !== 'intact') : [],
			unit: String(harvest?.value?.unit ?? issuance?.value?.quantity?.unit ?? 'bu'),
			harvested: harvest ? num(harvest.value?.value) : 0,
			issued: issuance ? num(issuance.value?.quantity?.value) : 0,
			retired: 0,
			outstanding: 0,
			retirements: [],
			status: 'unregistered'
		};
	});
	const originByUri = new Map(origins.map((o) => [o.uri, o]));

	// Movement of grain.
	const cells = new Map<string, Balance>();
	const cell = (did: string, origin: string): Balance => {
		const k = `${did}|${origin}`;
		let b = cells.get(k);
		if (!b) {
			b = { did, origin, inbound: 0, outbound: 0, retired: 0, balance: 0, unit: originByUri.get(origin)?.unit ?? 'bu' };
			cells.set(k, b);
		}
		return b;
	};
	for (const o of origins) if (o.harvest) cell(o.owner, o.uri).inbound += o.harvested;

	const transfers: TransferInfo[] = of(NS.transfer).map((rec) => {
		const v = rec.value ?? {};
		const to = String(v.to ?? '');
		const receipt = ackBy(rec.uri, to);
		const allocations = allocLines(v.allocations);
		const state = !receipt ? 'sent' : receipt.value?.acknowledged === false ? 'refused' : 'received';
		for (const al of allocations) {
			if (state === 'refused') continue;
			cell(rec.did, al.origin).outbound += al.qty;
			if (state === 'received') cell(to, al.origin).inbound += al.qty;
		}
		return {
			uri: rec.uri,
			rec,
			from: rec.did,
			to,
			commodity: String(v.commodity ?? ''),
			qty: num(v.quantity?.value),
			unit: String(v.quantity?.unit ?? ''),
			allocations,
			receipt,
			state
		};
	});

	const runs: RunInfo[] = of(NS.transformation).map((rec) => ({
		uri: rec.uri,
		rec,
		by: rec.did,
		process: String(rec.value?.process ?? ''),
		inputs: allocLines(rec.value?.inputs),
		outputs: ((rec.value?.outputs ?? []) as { commodity?: string; quantity?: { value?: string; unit?: string } }[]).map(
			(o) => ({ commodity: String(o?.commodity ?? ''), qty: num(o?.quantity?.value), unit: String(o?.quantity?.unit ?? '') })
		)
	}));

	const retirements: RetirementInfo[] = of(NS.retirement).map((rec) => {
		const v = rec.value ?? {};
		const lines: RetLine[] = allocLines(v.allocations).map((al) => {
			const o = originByUri.get(al.origin);
			const witness = o?.issuance ? ackBy(rec.uri, o.issuance.did) : undefined;
			const status = !witness ? 'pending' : witness.value?.acknowledged ? 'witnessed' : 'rejected';
			const line: RetLine = {
				rec,
				by: rec.did,
				origin: al.origin,
				regime: String(v.regime ?? ''),
				qty: al.qty,
				status,
				witness,
				comment: witness?.value?.comment
			};
			if (o) o.retirements.push(line);
			if (status !== 'rejected') cell(rec.did, al.origin).retired += al.qty;
			return line;
		});
		return { uri: rec.uri, rec, by: rec.did, regime: String(v.regime ?? ''), lines };
	});

	const flags: Flag[] = [];
	const fmt = (n: number) => n.toLocaleString('en-US');

	for (const o of origins) {
		o.retired = o.retirements.filter((r) => r.status === 'witnessed').reduce((s, r) => s + r.qty, 0);
		o.outstanding = o.issued - o.retired;
		const award = o.field?.award;
		const conflict = o.field?.conflict;
		o.status = !award
			? conflict
				? 'encumbered'
				: 'unregistered'
			: !o.verification
				? 'registered'
				: !o.issuance
					? 'verified'
					: o.outstanding > 0
						? 'issued'
						: 'retired';

		if (o.verification && !o.accreditation) {
			flags.push({
				kind: 'unaccredited',
				title: 'Unaccredited verifier',
				text: `${handle(o.verification.did)} verified "${o.title}" but holds no valid accreditation.`,
				uris: [o.verification.uri]
			});
		}
		if (o.verification && o.verificationBroken.length) {
			flags.push({
				kind: 'broken-seal',
				title: 'Broken seal',
				text: `The verification of "${o.title}" no longer matches ${o.verificationBroken.length} measurement(s). A measurement changed after it was verified.`,
				uris: [o.verification.uri, ...o.verificationBroken.map((s) => s.to)]
			});
		}
		if (o.issuance && o.issuanceBroken.length) {
			const names = o.issuanceBroken.map((s) => s.path).join(', ');
			flags.push({
				kind: 'broken-seal',
				title: 'Broken seal',
				text: `The issuance for "${o.title}" no longer matches its ${names}.`,
				uris: [o.issuance.uri, ...o.issuanceBroken.map((s) => s.to)]
			});
		}
		for (const r of o.retirements) {
			if (r.status === 'rejected') {
				flags.push({
					kind: 'rejected',
					title: 'Rejected retirement',
					text: `${handle(r.by)} tried to retire ${fmt(r.qty)} ${o.unit} of "${o.title}" under ${r.regime}. Registry: ${r.comment ?? 'no reason given'}`,
					uris: [r.rec.uri, ...(r.witness ? [r.witness.uri] : [])]
				});
			}
		}
		if (conflict && !award) {
			flags.push({
				kind: 'conflict',
				title: 'Conflict',
				text: `"${o.title}". ${handle(conflict.did)}: ${conflict.value?.summary ?? ''}`,
				uris: [conflict.uri, o.uri]
			});
		}
		if (o.retired > o.issued) {
			flags.push({
				kind: 'over-retired',
				title: 'Over-retired',
				text: `"${o.title}" has ${fmt(o.retired)} ${o.unit} retired against ${fmt(o.issued)} issued.`,
				uris: [o.uri]
			});
		}
	}

	const balances = [...cells.values()];
	for (const b of balances) {
		b.balance = b.inbound - b.outbound - b.retired;
		if (b.balance < 0) {
			const o = originByUri.get(b.origin);
			flags.push({
				kind: 'over-allocation',
				title: 'Over-allocation',
				text: `${handle(b.did)} passed on or retired ${fmt(b.outbound + b.retired)} ${b.unit} of "${o?.title ?? b.origin}" but received ${fmt(b.inbound)} (over by ${fmt(-b.balance)}).`,
				uris: [b.origin]
			});
		}
	}
	balances.sort((x, y) => {
		const a = (originByUri.get(x.origin)?.title ?? x.origin) + handle(x.did);
		const b = (originByUri.get(y.origin)?.title ?? y.origin) + handle(y.did);
		return a.localeCompare(b);
	});

	// The public collision surface: same cell, overlapping periods.
	const byCell = new Map<string, OriginInfo[]>();
	for (const o of origins) {
		if (!o.cell) continue;
		const list = byCell.get(o.cell);
		if (list) list.push(o);
		else byCell.set(o.cell, [o]);
	}
	for (const [c, list] of byCell) {
		for (let i = 0; i < list.length; i++) {
			for (let j = i + 1; j < list.length; j++) {
				const a = list[i];
				const b = list[j];
				if (overlaps(a.start, a.end, b.start, b.end)) {
					flags.push({
						kind: 'collision',
						title: 'Candidate collision',
						text: `Cell ${c} holds "${a.title}" and "${b.title}" with overlapping periods. Only a clearinghouse that sees the boundaries can decide.`,
						uris: [a.uri, b.uri]
					});
				}
			}
		}
	}
	flags.sort((a, b) => (a.title + a.text).localeCompare(b.title + b.text));
	origins.sort((a, b) => a.title.localeCompare(b.title));

	return {
		now,
		rows,
		byUri,
		accounts,
		fields,
		origins,
		programs,
		definitions,
		awards,
		transfers,
		runs,
		retirements,
		balances,
		flags,
		handle,
		of,
		origin: (uri) => (uri ? originByUri.get(uri) : undefined),
		balance: (did, origin) => cells.get(`${did}|${origin}`)?.balance ?? 0,
		acks,
		ackBy
	};
}

/** Every record that holds a strong reference to the given AT-URI. */
export function referrers(world: World, uri: string): { row: RecordRow; seal: Seal }[] {
	const out: { row: RecordRow; seal: Seal }[] = [];
	for (const row of world.rows) {
		for (const seal of sealsOf(row, world.byUri)) if (seal.to === uri) out.push({ row, seal });
	}
	return out;
}
