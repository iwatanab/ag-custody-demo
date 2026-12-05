// Every statement in the storyline must be something its signer can produce
// with a form in their own app. For each of the 46 statements this test fills
// in the matching action with the statement's own values and checks that the
// record the app would sign is the record the storyline signs.
import { describe, expect, it } from 'vitest';
import { ACTION_BY_ID, CAST_ROLES, collectionsFor, withDefaults, type Values } from '#lib/shared/actions.ts';
import { expand } from '#lib/shared/plan.ts';
import { tasksFor } from '#lib/shared/tasks.ts';
import { deriveWorld } from '#lib/shared/world.ts';
import { account, accounts, actors, NOW, plan, play } from './helpers.ts';

type Rec = Record<string, any>;
const day = (s: string) => s.slice(0, 10);
const allocs = (list: Rec[]) => Object.fromEntries(list.map((a) => [a.origin.uri, a.quantity.value]));

function recipe(key: string, r: Rec): { action: string; values: Values } {
	if (key.endsWith('.definition')) return { action: 'define-badge', values: { title: r.title, badgeType: r.badgeType, description: r.description } };
	if (key === 'accreditation.award')
		return { action: 'accredit-verifier', values: { badge: r.badge.uri, verifier: r.subject.did, validFrom: day(r.validFrom), validUntil: day(r.validUntil), note: r.note } };
	if (key === 'accreditation.response') return { action: 'accept-accreditation', values: { award: r.badgeAward.uri } };
	if (key.endsWith('.h3')) return { action: 'publish-cell', values: { name: r.name, cell: r.location.string, description: r.description } };
	if (key.endsWith('.boundary'))
		return {
			action: 'seal-boundary',
			values: { name: r.name, clearinghouse: actors.clearing.did, boundary: { digest: r.location.uri.split(';')[1] }, description: r.description }
		};
	if (key.endsWith('.field'))
		return { action: 'register-field', values: { title: r.title, rkey: `field-${key[4].toLowerCase()}`, cellLoc: r.locations[0].uri, boundaryLoc: r.locations[1].uri, sourceId: r.sameAs[0] } };
	if (key.endsWith('.season'))
		return {
			action: 'start-season',
			values: {
				field: `at://${actors[key.slice(0, 5)].did}/org.hypercerts.entity.feature/field-${key[4].toLowerCase()}`,
				title: r.title,
				shortDescription: r.shortDescription,
				scope: r.workScope.scope,
				startDate: day(r.startDate),
				endDate: day(r.endDate),
				agent: r.contributors[1]?.contributorIdentity.identity ?? '',
				rkey: `field-${key[4].toLowerCase()}-2026`
			}
		};
	if (key === 'program') return { action: 'open-program', values: { title: r.title, shortDescription: r.shortDescription, seasons: r.items.map((i: Rec) => i.itemIdentifier.uri) } };
	if (key.endsWith('.enrolment')) return { action: 'confirm-enrolment', values: { season: r.subject.uri, program: r.context.uri, comment: r.comment } };
	if (key.endsWith('.exclusivity'))
		return { action: 'award-exclusivity', values: { badge: r.badge.uri, field: r.subject.uri, validFrom: day(r.validFrom), validUntil: day(r.validUntil), note: r.note } };
	if (key.endsWith('.conflict')) return { action: 'report-conflict', values: { field: r.subject.uri, summary: r.summary } };
	if (key.endsWith('.harvest'))
		return { action: 'declare-harvest', values: { season: r.subjects[0].uri, value: r.value, startDate: day(r.startDate), endDate: day(r.endDate), methodType: r.methodType, comment: r.comment } };
	if (key.endsWith('.receipt')) return { action: 'confirm-receipt', values: { transfer: r.subject.uri, comment: r.comment } };
	if (key.endsWith('.delivery') || key.startsWith('shipment.'))
		return {
			action: 'ship',
			values: { to: r.to, commodity: r.commodity, quantity: r.quantity.value, unit: r.quantity.unit, eventTime: r.eventTime, custodyModel: r.custodyModel, allocations: allocs(r.allocations), comment: r.comment }
		};
	if (key.endsWith('.ci'))
		return {
			action: 'publish-score',
			values: { season: r.subjects[0].uri, value: r.value, methodType: r.methodType, methodURI: r.methodURI, evidence: { digest: r.evidenceURI[0].split(';')[1] }, comment: r.comment }
		};
	if (key.endsWith('.verification')) return { action: 'verify', values: { season: r.subject.uri, conforms: r.score.value, summary: r.summary } };
	if (key.endsWith('.issuance'))
		return { action: 'issue', values: { season: r.subject.uri, quantity: r.quantity.value, startDate: day(r.startDate), endDate: day(r.endDate), serial: r.serial, comment: r.comment } };
	if (key.startsWith('run.'))
		return {
			action: 'record-run',
			values: {
				process: r.process,
				inputs: allocs(r.inputs),
				inputCommodity: r.inputCommodity,
				outputCommodity: r.outputs[0].commodity,
				outputQuantity: r.outputs[0].quantity.value,
				outputUnit: r.outputs[0].quantity.unit,
				startDate: day(r.startDate),
				endDate: day(r.endDate),
				comment: r.comment
			}
		};
	if (key.endsWith('.witness')) return { action: 'witness-retirement', values: { retirement: r.subject.uri, comment: r.comment } };
	if (key.endsWith('.rejection')) return { action: 'reject-retirement', values: { retirement: r.subject.uri, comment: r.comment } };
	if (key.startsWith('retirement.'))
		return { action: 'retire', values: { regime: r.regime, allocations: allocs(r.allocations), startDate: day(r.startDate), endDate: day(r.endDate), basis: r.basis.uri, statement: r.statement } };
	throw new Error(`no recipe for ${key}`);
}

const strip = (r: Rec) => {
	const { createdAt: _c, ...rest } = r;
	return rest;
};

// Statements a party reaches from a prompt in its own task list, rather than from the action menu.
const PROMPTED = new Set(['define-badge', 'accredit-verifier', 'accept-accreditation', 'open-program', 'confirm-enrolment', 'award-exclusivity', 'report-conflict', 'declare-harvest', 'ship', 'confirm-receipt', 'publish-score', 'verify', 'issue', 'record-run', 'retire', 'witness-retirement', 'reject-retirement', 'seal-boundary', 'register-field', 'start-season']);

describe('the storyline can be performed by hand', () => {
	plan.steps.forEach((step, i) => {
		it(`${String(i + 1).padStart(2, '0')} ${step.key}: ${step.actor} can sign it from a form`, () => {
			const before = play(i);
			const world = deriveWorld(before.rows, accounts, NOW);
			const me = account(step.actor);
			const expected = expand(step, before.refs, actors, NOW);
			const { action: id, values } = recipe(step.key, expected.record as Rec);
			const action = ACTION_BY_ID.get(id)!;
			const ctx = { me, world, now: NOW };

			expect(action.roles).toContain(CAST_ROLES[step.actor]);
			expect(collectionsFor(me.role)).toContain(step.collection);

			const built = action.build(withDefaults(action, ctx, values), ctx);
			expect(built.collection).toBe(expected.collection);
			expect(built.rkey).toBe(expected.rkey);
			expect(strip(built.record)).toEqual(strip(expected.record as Rec));
			expect(action.say(values, ctx).length).toBeGreaterThan(10);

			// The party is prompted for it, unless it is the first thing a party publishes about itself.
			if (PROMPTED.has(id)) {
				const mine = tasksFor(world).filter((t) => t.did === me.did);
				expect(mine.flatMap((t) => t.offers.map((o) => o.actionId))).toContain(id);
			}
		});
	});

	it('defaults alone rebuild the plain statements', () => {
		// Opening the form from the task and pressing Review must already give a valid record.
		const before = play(plan.steps.findIndex((s) => s.key === 'farmA.delivery.receipt'));
		const world = deriveWorld(before.rows, accounts, NOW);
		const me = account('aggregator');
		const task = tasksFor(world).find((t) => t.did === me.did && t.offers[0].actionId === 'confirm-receipt')!;
		const action = ACTION_BY_ID.get('confirm-receipt')!;
		const ctx = { me, world, now: NOW };
		const built = action.build(withDefaults(action, ctx, task.offers[0].prefill), ctx);
		expect(built.record).toMatchObject({ acknowledged: true, comment: 'Received 35,200 bu.' });
	});
});

describe('who can act next', () => {
	it('suggests rejecting the double retirement and witnessing the honest ones', () => {
		const at = (key: string) => {
			const i = plan.steps.findIndex((s) => s.key === key);
			const world = deriveWorld(play(i).rows, accounts, NOW);
			return tasksFor(world).find((t) => t.did === account('registry').did && t.id.startsWith('witness:'))!;
		};
		expect(at('retirement.fuel.witness').offers[0].actionId).toBe('witness-retirement');
		expect(at('retirement.food.witness').offers[0].actionId).toBe('witness-retirement');
		const double = at('retirement.double.rejection');
		expect(double.offers[0].actionId).toBe('reject-retirement');
		expect(double.why).toContain('only 0 bu of Field A are outstanding');
	});

	it('suggests a conflict report for the field that shares a cell with an awarded one', () => {
		const i = plan.steps.findIndex((s) => s.key === 'farmC.conflict');
		const world = deriveWorld(play(i).rows, accounts, NOW);
		const t = tasksFor(world).find((x) => x.id.startsWith('decide:') && x.title.includes('Field C'))!;
		expect(t.offers[0].actionId).toBe('report-conflict');
	});

	it('will not offer issuance when a seal is broken', () => {
		const i = plan.steps.findIndex((s) => s.key === 'farmA.issuance');
		const before = play(i);
		const rows = before.rows.map((r) => (r.uri === before.refs['farmA.ci'].uri ? { ...r, cid: 'bafyreichanged' } : r));
		const t = tasksFor(deriveWorld(rows, accounts, NOW)).find((x) => x.id === `issue:${before.refs['farmA.season'].uri}`)!;
		expect(t.kind).toBe('blocked');
		expect(t.offers).toHaveLength(0);
	});

	it('leaves nobody blocked on another party at the end, except Field C', () => {
		const world = deriveWorld(play().rows, accounts, NOW);
		const waiting = tasksFor(world).filter((t) => t.kind === 'waiting');
		expect(waiting.map((t) => t.title)).toEqual(['Declare the harvest of Field C']);
	});
});
