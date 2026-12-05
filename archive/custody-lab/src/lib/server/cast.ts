// The demo accounts, read from the storyline file. Each plays one user type.

import planText from '../../../demo/demo-plan.txt?raw';
import { CAST_ROLES } from '#lib/shared/actions.ts';
import { parsePlan } from '#lib/shared/plan.ts';
import type { RoleId } from '#lib/shared/types.ts';
import { hub } from './hub.ts';

export const plan = parsePlan(planText);

export interface Cast {
	key: string;
	prefix: string;
	about: string;
	role: RoleId;
}

export const cast: Cast[] = plan.cast.map((c) => ({ ...c, role: CAST_ROLES[c.key] ?? 'farm' }));

export function handleFor(c: { prefix: string }): string {
	const d = hub.network.handleDomain;
	return d ? `${c.prefix}${d.startsWith('.') ? d : `.${d}`}` : '';
}

/** If a handle belongs to a demo account, say which. */
export function castFor(handle: string): Cast | undefined {
	return cast.find((c) => handleFor(c) === handle);
}
