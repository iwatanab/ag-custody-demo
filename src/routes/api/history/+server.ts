import type { RequestHandler } from './$types';
import { recordHistory } from '#lib/server/sources/hyperindex.ts';

// Earlier versions of one record, as kept by the index.
export const GET: RequestHandler = async ({ url }) => {
	const uri = url.searchParams.get('uri') ?? '';
	if (!uri.startsWith('at://')) return Response.json({ versions: [] });
	try {
		return Response.json({ versions: await recordHistory(uri) });
	} catch (e) {
		return Response.json({ versions: [], error: (e as Error).message });
	}
};
