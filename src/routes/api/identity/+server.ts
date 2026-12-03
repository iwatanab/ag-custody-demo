import type { RequestHandler } from './$types';
import { resolveIdentity } from '#lib/server/sources/plc.ts';

// The DID document and the directory's log of operations for one account.
export const GET: RequestHandler = async ({ url }) => {
	try {
		return Response.json(await resolveIdentity(url.searchParams.get('did') ?? ''));
	} catch (e) {
		return Response.json({ error: (e as Error).message }, { status: 502 });
	}
};
