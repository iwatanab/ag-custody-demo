import type { RequestHandler } from './$types';
import { checkRecord, templateFor } from '#lib/server/lexicons.ts';

// Check a record against its Lexicon without signing anything.
export const POST: RequestHandler = async ({ request }) => {
	const body = await request.json().catch(() => null);
	if (!body || typeof body.collection !== 'string') return Response.json({ error: 'Send { collection, record }.' }, { status: 400 });
	return Response.json(checkRecord(body.collection, body.record, body.rkey));
};

// A starting record for a collection: its required members.
export const GET: RequestHandler = ({ url }) => {
	const collection = url.searchParams.get('collection') ?? '';
	return Response.json({ record: templateFor(collection, new Date().toISOString()) });
};
