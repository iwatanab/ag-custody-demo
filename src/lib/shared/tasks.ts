// Who can act next. Computed from the records alone, so the apps, the board in
// the network view and a test can all ask the same question.

import type { Values } from './actions.ts';
import type { World } from './world.ts';
import { NS } from './nsid.ts';

export interface Offer {
	actionId: string;
	prefill: Values;
}

export interface Task {
	id: string;
	/** The account that can act. */
	did: string;
	/**
	 * waiting: another party is held up until this is done.
	 * available: something this party holds and may move or claim.
	 * blocked: cannot proceed, with the reason.
	 */
	kind: 'waiting' | 'available' | 'blocked';
	title: string;
	why: string;
	subject?: string;
	/** Parties who are waiting on this. */
	about: string[];
	offers: Offer[];
}

const fmt = (n: number) => n.toLocaleString('en-US');

export function tasksFor(world: World): Task[] {
	const tasks: Task[] = [];
	const role = (r: string) => world.accounts.filter((a) => a.role === r);
	const h = world.handle;

	// Accreditor: say what accreditation means, then vouch for each verifier.
	for (const acc of role('accreditor')) {
		const defs = world.definitions.filter((d) => d.did === acc.did);
		const verifiers = role('verifier').filter((v) => !world.awards.some((a) => a.by === acc.did && a.subjectDid === v.did && a.valid));
		if (!defs.length && verifiers.length) {
			tasks.push({
				id: `define-badge:${acc.did}`,
				did: acc.did,
				kind: 'waiting',
				title: 'Define your accreditation',
				why: 'An award needs a badge definition to point at. You have not published one.',
				about: verifiers.map((v) => v.did),
				offers: [{ actionId: 'define-badge', prefill: {} }]
			});
		} else {
			for (const v of verifiers) {
				tasks.push({
					id: `accredit:${acc.did}:${v.did}`,
					did: acc.did,
					kind: 'waiting',
					title: `Accredit ${h(v.did)}`,
					why: `${h(v.did)} holds no valid accreditation. Its verification statements will be flagged until it does.`,
					about: [v.did],
					offers: [{ actionId: 'accredit-verifier', prefill: { verifier: v.did } }]
				});
			}
		}
	}

	// Verifier: accept awards made to you.
	for (const a of world.awards) {
		if (a.subjectDid && !a.response && world.accounts.some((x) => x.did === a.subjectDid)) {
			tasks.push({
				id: `accept:${a.uri}`,
				did: a.subjectDid,
				kind: 'waiting',
				title: `Accept "${a.title}"`,
				why: `${h(a.by)} awarded it to you, valid ${a.validFrom?.slice(0, 10) ?? '?'} to ${a.validUntil?.slice(0, 10) ?? '?'}.`,
				subject: a.uri,
				about: [a.by],
				offers: [{ actionId: 'accept-accreditation', prefill: { award: a.uri } }]
			});
		}
	}

	// Clearinghouse: decide on every field that has no decision.
	for (const ch of role('clearinghouse')) {
		const undecided = world.fields.filter((f) => !f.award && !f.conflict);
		const defs = world.definitions.filter((d) => d.did === ch.did);
		if (!defs.length) {
			tasks.push({
				id: `define-badge:${ch.did}`,
				did: ch.did,
				kind: undecided.length ? 'waiting' : 'available',
				title: 'Define the exclusivity badge',
				why: 'An exclusivity award needs a badge definition to point at. You have not published one.',
				about: undecided.map((f) => f.owner),
				offers: [{ actionId: 'define-badge', prefill: {} }]
			});
			continue;
		}
		for (const f of undecided) {
			const mine = !f.boundary || f.boundary.authority === ch.handle;
			if (!mine) continue;
			const rivals = world.fields.filter(
				(o) => o.uri !== f.uri && o.cell && o.cell === f.cell && (o.award || world.origins.some((s) => s.field?.uri === o.uri))
			);
			const held = rivals.find((r) => r.award);
			tasks.push({
				id: `decide:${f.uri}`,
				did: ch.did,
				kind: 'waiting',
				title: `Decide on ${f.title} (${h(f.owner)})`,
				why: held
					? `It shares public cell ${f.cell} with ${held.title}, which already holds an award. Only you hold the boundaries that settle whether they overlap.`
					: rivals.length
						? `It shares public cell ${f.cell} with ${rivals.map((r) => r.title).join(', ')}. Compare the boundaries you hold.`
						: `No other field is published in cell ${f.cell ?? '?'}.`,
				subject: f.uri,
				about: [f.owner],
				offers: held
					? [
							{ actionId: 'report-conflict', prefill: { field: f.uri } },
							{ actionId: 'award-exclusivity', prefill: { field: f.uri } }
						]
					: [
							{ actionId: 'award-exclusivity', prefill: { field: f.uri } },
							{ actionId: 'report-conflict', prefill: { field: f.uri } }
						]
			});
		}
	}

	// Data agent: list the seasons that name you, then score the enrolled ones.
	for (const ag of role('agent')) {
		const programs = world.programs.filter((p) => p.owner === ag.did);
		const named = world.origins.filter((o) =>
			((o.rec.value?.contributors ?? []) as { contributorIdentity?: { identity?: string } }[]).some(
				(c) => c?.contributorIdentity?.identity === ag.did
			)
		);
		const unlisted = named.filter((o) => !programs.some((p) => p.items.includes(o.uri)));
		if (unlisted.length) {
			tasks.push({
				id: `list:${ag.did}:${unlisted.map((o) => o.rec.rkey).join(',')}`,
				did: ag.did,
				kind: 'waiting',
				title: programs.length ? `Add ${unlisted.length} season(s) to your program` : 'Open a program',
				why: `${unlisted.map((o) => o.short).join(', ')} name you as data agent but are not listed in a program.`,
				about: [...new Set(unlisted.map((o) => o.owner))],
				offers: programs.length
					? [{ actionId: 'add-to-program', prefill: { program: programs[0].uri, seasons: unlisted.map((o) => o.uri) } }]
					: [{ actionId: 'open-program', prefill: { seasons: unlisted.map((o) => o.uri) } }]
			});
		}
		for (const o of world.origins) {
			const enrolled = o.enrolments.some((e) => e.program.owner === ag.did && e.ack?.value?.acknowledged === true);
			if (enrolled && o.harvest && !o.score) {
				tasks.push({
					id: `score:${o.uri}`,
					did: ag.did,
					kind: 'waiting',
					title: `Publish the score for ${o.short}`,
					why: `${h(o.owner)} confirmed enrolment and declared a harvest of ${fmt(o.harvested)} ${o.unit}.`,
					subject: o.uri,
					about: [o.owner],
					offers: [{ actionId: 'publish-score', prefill: { season: o.uri } }]
				});
			}
		}
	}

	// Farms.
	for (const o of world.origins) {
		for (const e of o.enrolments) {
			if (!e.ack) {
				tasks.push({
					id: `enrol:${o.uri}:${e.program.uri}`,
					did: o.owner,
					kind: 'waiting',
					title: `Confirm enrolment of ${o.short}`,
					why: `${h(e.program.owner)} listed it in "${e.program.title}". It cannot act for you until you consent.`,
					subject: o.uri,
					about: [e.program.owner],
					offers: [{ actionId: 'confirm-enrolment', prefill: { season: o.uri, program: e.program.uri } }]
				});
			}
		}
		if (!o.harvest) {
			tasks.push({
				id: `harvest:${o.uri}`,
				did: o.owner,
				kind: 'waiting',
				title: `Declare the harvest of ${o.short}`,
				why: 'No harvested quantity is published for this season. Nothing can be scored, verified or shipped without it.',
				subject: o.uri,
				about: o.enrolments.map((e) => e.program.owner),
				offers: [{ actionId: 'declare-harvest', prefill: { season: o.uri } }]
			});
		}
	}
	for (const farm of role('farm')) {
		const fields = world.fields.filter((f) => f.owner === farm.did);
		const cited = new Set(fields.flatMap((f) => ((f.rec.value?.locations ?? []) as { uri: string }[]).map((l) => l.uri)));
		const loose = world.of(NS.location).filter((l) => l.did === farm.did && !cited.has(l.uri));
		const cell = loose.find((l) => l.value?.locationType === 'h3');
		const bound = loose.find((l) => l.value?.locationType === 'geojson');
		if (cell && !bound) {
			tasks.push({
				id: `seal:${cell.uri}`,
				did: farm.did,
				kind: 'available',
				title: 'Seal the boundary',
				why: `"${cell.value?.name ?? 'Your location'}" is published. Seal the exact boundary next, then publish the field.`,
				about: [],
				offers: [
					{ actionId: 'seal-boundary', prefill: {} },
					{ actionId: 'register-field', prefill: { cellLoc: cell.uri } }
				]
			});
		} else if (cell) {
			tasks.push({
				id: `field:${cell.uri}`,
				did: farm.did,
				kind: 'available',
				title: 'Publish the field',
				why: 'Its public cell and sealed boundary are published. The field record ties them together.',
				about: [],
				offers: [{ actionId: 'register-field', prefill: { cellLoc: cell.uri, boundaryLoc: bound?.uri } }]
			});
		}
		for (const f of fields) {
			if (!world.origins.some((o) => o.field?.uri === f.uri)) {
				tasks.push({
					id: `season:${f.uri}`,
					did: farm.did,
					kind: 'available',
					title: `Start a season on ${f.title}`,
					why: 'The field is published but has no season. A season is the origin that scores and claims point at.',
					subject: f.uri,
					about: [],
					offers: [{ actionId: 'start-season', prefill: { field: f.uri } }]
				});
			}
		}
	}

	// Verifier: seasons with both numbers.
	for (const v of role('verifier')) {
		for (const o of world.origins) {
			if (o.harvest && o.score && !o.verification) {
				tasks.push({
					id: `verify:${o.uri}`,
					did: v.did,
					kind: 'waiting',
					title: `Verify ${o.short}`,
					why: `Harvest ${fmt(o.harvested)} ${o.unit} by ${h(o.harvest.did)} and score ${o.score.value?.value} ${o.score.value?.unit} by ${h(o.score.did)} are published.`,
					subject: o.uri,
					about: [o.owner, o.score.did],
					offers: [{ actionId: 'verify', prefill: { season: o.uri } }]
				});
			}
		}
	}

	// Registry: issue what is verified and exclusive; witness or reject retirements.
	for (const reg of role('registry')) {
		for (const o of world.origins) {
			if (!o.verification || o.issuance) continue;
			const reasons: string[] = [];
			if (!o.field?.award) reasons.push(o.field?.conflict ? 'the clearinghouse reported a conflict on its field' : 'its field has no exclusivity award');
			if (!o.accreditation) reasons.push(`${h(o.verification.did)} holds no valid accreditation`);
			if (o.verificationBroken.length) reasons.push('a measurement changed after it was verified');
			if (o.verification.value?.score?.value === '0') reasons.push('the verifier found it does not conform');
			tasks.push({
				id: `issue:${o.uri}`,
				did: reg.did,
				kind: reasons.length ? 'blocked' : 'waiting',
				title: reasons.length ? `Cannot issue ${o.short}` : `Issue ${o.short}`,
				why: reasons.length
					? `${reasons.join('; ')}.`.replace(/^./, (c) => c.toUpperCase())
					: `Verified by ${h(o.verification.did)}, exclusive, ${fmt(o.harvested)} ${o.unit} harvested.`,
				subject: o.uri,
				about: [o.owner],
				offers: reasons.length ? [] : [{ actionId: 'issue', prefill: { season: o.uri } }]
			});
		}
		for (const r of world.retirements) {
			const pending = r.lines.filter((l) => l.status === 'pending' && world.origin(l.origin)?.issuance?.did === reg.did);
			if (!pending.length) continue;
			const problems = pending
				.map((l) => {
					const o = world.origin(l.origin)!;
					const holds = world.balance(r.by, l.origin) + l.qty;
					if (l.qty > o.outstanding) return `only ${fmt(Math.max(0, o.outstanding))} ${o.unit} of ${o.short} are outstanding`;
					if (l.qty > holds) return `${h(r.by)} holds ${fmt(Math.max(0, holds))} ${o.unit} of ${o.short}`;
					return '';
				})
				.filter(Boolean);
			const what = pending.map((l) => `${fmt(l.qty)} ${world.origin(l.origin)?.unit ?? ''} of ${world.origin(l.origin)?.short}`).join(', ');
			tasks.push({
				id: `witness:${r.uri}`,
				did: reg.did,
				kind: 'waiting',
				title: `Witness or reject: ${h(r.by)} retires ${what}`,
				why: problems.length
					? `Under ${r.regime}. Check first: ${problems.join('; ')}.`
					: `Under ${r.regime}. The quantity is outstanding and ${h(r.by)} holds it.`,
				subject: r.uri,
				about: [r.by],
				offers: problems.length
					? [
							{ actionId: 'reject-retirement', prefill: { retirement: r.uri } },
							{ actionId: 'witness-retirement', prefill: { retirement: r.uri } }
						]
					: [
							{ actionId: 'witness-retirement', prefill: { retirement: r.uri } },
							{ actionId: 'reject-retirement', prefill: { retirement: r.uri } }
						]
			});
		}
	}

	// Anyone sent a shipment.
	for (const t of world.transfers) {
		if (t.receipt || !world.accounts.some((a) => a.did === t.to)) continue;
		tasks.push({
			id: `receipt:${t.uri}`,
			did: t.to,
			kind: 'waiting',
			title: `Confirm receipt of ${fmt(t.qty)} ${t.unit} of ${t.commodity}`,
			why: `${h(t.from)} says it shipped this to you${t.allocations.length ? `, carrying ${t.allocations.map((a) => `${fmt(a.qty)} of ${world.origin(a.origin)?.short ?? 'an origin'}`).join(' and ')}` : ''}.`,
			subject: t.uri,
			about: [t.from],
			offers: [
				{ actionId: 'confirm-receipt', prefill: { transfer: t.uri } },
				{ actionId: 'refuse-receipt', prefill: { transfer: t.uri } }
			]
		});
	}

	// Anyone holding an attribute may move it or claim it.
	for (const b of world.balances) {
		if (b.balance <= 0) continue;
		const acct = world.accounts.find((a) => a.did === b.did);
		const o = world.origin(b.origin);
		if (!acct?.role || !o) continue;
		const alloc = { [b.origin]: String(b.balance) };
		const offers: Offer[] = [];
		if (acct.role === 'farm' || acct.role === 'aggregator') {
			offers.push({ actionId: 'ship', prefill: { quantity: String(b.balance), unit: b.unit, allocations: alloc } });
		} else if (acct.role === 'processor') {
			offers.push({ actionId: 'record-run', prefill: { inputs: alloc } });
			if (o.issuance) offers.push({ actionId: 'retire', prefill: { allocations: alloc } });
			offers.push({ actionId: 'ship', prefill: { allocations: alloc } });
		} else if (acct.role === 'brand') {
			if (o.issuance) offers.push({ actionId: 'retire', prefill: { allocations: alloc } });
		}
		if (!offers.length) continue;
		tasks.push({
			id: `hold:${b.did}:${b.origin}`,
			did: b.did,
			kind: 'available',
			title: `You hold ${fmt(b.balance)} ${b.unit} of ${o.short}`,
			why:
				acct.role === 'farm'
					? 'Harvested and still with you.'
					: o.issuance
						? 'Received with its origin. The attribute is issued, so it can be retired once.'
						: 'Received with its origin. The attribute is not issued yet, so it cannot be retired.',
			subject: b.origin,
			about: [],
			offers
		});
	}

	return tasks;
}

/** What this party is waiting on others for. */
export function waitingOn(tasks: Task[], did: string): Task[] {
	return tasks.filter((t) => t.did !== did && t.kind !== 'available' && t.about.includes(did));
}
