import { describe, expect, it } from 'vitest';
import { matchPlan } from '#lib/shared/plan.ts';
import { actors, edit, plan, play } from './helpers.ts';

describe('recognising the storyline on the network', () => {
	it('parses the cast, the parts and every statement', () => {
		expect(plan.cast).toHaveLength(11);
		expect(plan.parts).toHaveLength(8);
		expect(plan.steps).toHaveLength(46);
		expect(plan.steps[0]).toMatchObject({ key: 'accreditation.definition', actor: 'accreditor', part: 0 });
		expect(plan.steps.at(-1)).toMatchObject({ key: 'retirement.double.rejection', part: 7 });
	});

	it('finds all 46 with nothing remembered, as after a server restart', () => {
		const { rows, refs } = play();
		const m = matchPlan(plan, actors, rows, {});
		expect(Object.keys(m.found)).toHaveLength(46);
		expect(m.next).toBeNull();
		for (const [k, f] of Object.entries(m.found)) {
			expect(f.uri, k).toBe(refs[k].uri);
			expect(f.changed, k).toBe(false);
		}
	});

	it('knows where a half-told story stopped', () => {
		const m = matchPlan(plan, actors, play(20).rows, {});
		expect(Object.keys(m.found)).toHaveLength(20);
		expect(m.next).toBe(plan.steps[20].key);
	});

	it('still recognises a statement whose record was edited afterwards', () => {
		const { rows, refs } = play();
		const m = matchPlan(plan, actors, edit(rows, refs['farmA.ci'].uri, (v) => (v.value = '3900')), {});
		expect(m.found['farmA.ci']).toMatchObject({ uri: refs['farmA.ci'].uri, changed: true });
		expect(Object.values(m.found).filter((f) => f.changed)).toHaveLength(1);
		expect(m.next).toBeNull();
	});

	it('does not confuse extra records from free play with the storyline', () => {
		const { rows } = play(10);
		const extra = { ...rows[4], uri: rows[4].uri.replace(/[^/]+$/, '3mzzzzzzzzzzz'), rkey: '3mzzzzzzzzzzz', value: { ...rows[4].value, name: 'Another field' } };
		const m = matchPlan(plan, actors, [...rows, extra], {});
		expect(Object.keys(m.found)).toHaveLength(10);
		expect(Object.values(m.found).map((f) => f.uri)).not.toContain(extra.uri);
	});

	it('waits for the accounts before anything else', () => {
		const m = matchPlan(plan, {}, [], {});
		expect(m.next).toBe('accreditation.definition');
	});
});
