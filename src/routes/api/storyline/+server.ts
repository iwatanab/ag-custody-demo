import type { RequestHandler } from './$types';
import { hub } from '#lib/server/hub.ts';
import { pause, publishAll, publishNext, reset, setup } from '#lib/server/storyline.ts';

// Controls for the presenter: create the demo accounts, publish statements, reset.
export const POST: RequestHandler = async ({ request }) => {
	const body = await request.json().catch(() => ({}));
	switch (body.op) {
		case 'setup':
			await setup();
			break;
		case 'next':
			await publishNext();
			break;
		case 'all':
			// Runs on its own; progress arrives on the event stream.
			publishAll();
			break;
		case 'pause':
			pause();
			break;
		case 'reset':
			await reset();
			break;
		default:
			return Response.json({ error: 'Unknown operation.' }, { status: 400 });
	}
	return Response.json({ ok: !hub.storylineState.error, error: hub.storylineState.error });
};
