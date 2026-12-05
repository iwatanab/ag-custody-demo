import type { RequestHandler } from './$types';
import { getLexicon, listLexicons } from '#lib/server/lexicons.ts';

// The Lexicons this app checks against: the list, or one document.
export const GET: RequestHandler = ({ url }) => {
	const id = url.searchParams.get('id');
	if (!id) return Response.json({ lexicons: listLexicons() });
	const doc = getLexicon(id);
	return doc ? Response.json({ lexicon: doc }) : Response.json({ error: `No Lexicon named ${id} is loaded.` }, { status: 404 });
};
