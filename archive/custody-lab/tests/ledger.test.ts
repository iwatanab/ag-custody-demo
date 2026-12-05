import { describe, expect, it } from 'vitest';
import { deriveWorld, referrers, sealsOf } from '#lib/shared/world.ts';
import { accounts, account, edit, NOW, play } from './helpers.ts';

describe('the ledger, derived from the full storyline', () => {
	const { rows, refs } = play();
	const world = deriveWorld(rows, accounts, NOW);
	const origin = (key: string) => world.origin(refs[key].uri)!;

	it('reads 46 statements', () => expect(rows).toHaveLength(46));

	it('gives each origin the status the reference ledger gives', () => {
		expect(origin('farmA.season')).toMatchObject({ status: 'retired', issued: 35200, retired: 35200, outstanding: 0 });
		expect(origin('farmB.season')).toMatchObject({ status: 'retired', issued: 17200, retired: 17200 });
		expect(origin('farmC.season')).toMatchObject({ status: 'encumbered', issued: 0 });
	});

	it('records the rejected second retirement of Field A', () => {
		const lines = origin('farmA.season').retirements;
		expect(lines.map((l) => [l.regime, l.qty, l.status])).toEqual([
			['us-45z', 35200, 'witnessed'],
			['ghgp-scope3', 10000, 'rejected']
		]);
	});

	it('shows the processor over-allocated Field A by 10,000 bu', () => {
		const b = world.balances.find((x) => x.did === account('processor').did && x.origin === refs['farmA.season'].uri)!;
		expect(b).toMatchObject({ inbound: 35200, outbound: 10000, retired: 35200, balance: -10000 });
		expect(world.balances.filter((x) => x.balance < 0)).toHaveLength(1);
	});

	it('raises exactly the four planted flags', () => {
		expect(world.flags.map((f) => f.kind).sort()).toEqual(['collision', 'conflict', 'over-allocation', 'rejected']);
	});

	it('finds the verifier accredited and every seal intact', () => {
		expect(origin('farmA.season').accreditation?.by).toBe(account('accreditor').did);
		expect(rows.flatMap((r) => sealsOf(r, world.byUri)).every((s) => s.state === 'intact')).toBe(true);
	});

	it('lists what points at a record', () => {
		const back = referrers(world, refs['farmA.season'].uri).map((x) => x.row.collection.split('.').pop());
		expect(back).toContain('issuance');
		expect(back).toContain('retirement');
	});
});

describe('breaking a seal', () => {
	const { rows, refs } = play();
	const changed = edit(rows, refs['farmA.ci'].uri, (v) => (v.value = '3900'));
	const world = deriveWorld(changed, accounts, NOW);

	it('breaks the verification and the issuance that pointed at the old version', () => {
		const flags = world.flags.filter((f) => f.kind === 'broken-seal');
		expect(flags).toHaveLength(2);
		const o = world.origin(refs['farmA.season'].uri)!;
		expect(o.verificationBroken).toHaveLength(1);
		expect(o.issuanceBroken.map((s) => s.path)).toEqual(['attribute']);
	});

	it('still knows which CID was signed and which is current', () => {
		const seal = world.origin(refs['farmA.season'].uri)!.issuanceBroken[0];
		expect(seal.cid).toBe(refs['farmA.ci'].cid);
		expect(seal.currentCid).not.toBe(seal.cid);
	});
});

describe('an unaccredited verifier', () => {
	it('is flagged when the award is missing', () => {
		const { rows, refs } = play();
		const world = deriveWorld(rows.filter((r) => r.uri !== refs['accreditation.award'].uri), accounts, NOW);
		expect(world.flags.filter((f) => f.kind === 'unaccredited')).toHaveLength(2);
	});
	it('is flagged when the award has expired', () => {
		const { rows } = play();
		const world = deriveWorld(rows, accounts, '2028-06-01T00:00:00.000Z');
		expect(world.flags.some((f) => f.kind === 'unaccredited')).toBe(true);
	});
});
