import type { RequestHandler } from './$types';
import type { WriteRequest } from '#lib/shared/types.ts';
import { Refusal, write } from '#lib/server/writer.ts';

// Sign one record as one demo account. The body is exactly what the signing sheet showed.
export const POST: RequestHandler = async ({ request }) => {
	if (!request.headers.get('content-type')?.includes('application/json')) {
		return Response.json({ error: 'Send JSON.' }, { status: 415 });
	}
	let body: WriteRequest;
	try {
		body = await request.json();
	} catch {
		return Response.json({ error: 'The request body is not JSON.' }, { status: 400 });
	}
	try {
		return Response.json(await write(body, 'app'));
	} catch (e) {
		if (e instanceof Refusal) return Response.json({ error: e.message, hint: e.hint }, { status: e.status });
		return Response.json({ error: (e as Error).message }, { status: 500 });
	}
};
