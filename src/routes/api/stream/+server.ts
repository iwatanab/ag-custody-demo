import type { RequestHandler } from './$types';
import type { Wire } from '#lib/shared/types.ts';
import { cast } from '#lib/server/cast.ts';
import { hub } from '#lib/server/hub.ts';

// One server-sent event stream per browser window: a snapshot, then every change.
export const GET: RequestHandler = ({ url, request }) => {
	const as = url.searchParams.get('as') ?? '';
	const actor = cast.some((c) => c.key === as) ? as : undefined;
	const enc = new TextEncoder();
	let stop = () => {};

	const stream = new ReadableStream<Uint8Array>({
		start(controller) {
			let closed = false;
			const send = (msg: Wire) => {
				if (closed) return;
				try {
					controller.enqueue(enc.encode(`data: ${JSON.stringify(msg)}\n\n`));
				} catch {
					stop();
				}
			};
			send({ t: 'snapshot', ...hub.snapshot() });
			const unsubscribe = hub.subscribe(send, actor);
			const beat = setInterval(() => {
				try {
					controller.enqueue(enc.encode(': beat\n\n'));
				} catch {
					stop();
				}
			}, 15000);
			const forget = hub.onShutdown(() => stop());
			stop = () => {
				if (closed) return;
				closed = true;
				clearInterval(beat);
				unsubscribe();
				forget();
				try {
					controller.close();
				} catch {
					// Already closed by the browser.
				}
			};
			request.signal.addEventListener('abort', stop);
		},
		cancel() {
			stop();
		}
	});

	return new Response(stream, {
		headers: {
			'content-type': 'text/event-stream; charset=utf-8',
			'cache-control': 'no-cache, no-transform',
			'x-accel-buffering': 'no',
			connection: 'keep-alive'
		}
	});
};
