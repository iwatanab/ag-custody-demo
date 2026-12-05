import type { RequestHandler } from './$types';

// For Render's health check. Says nothing about the network.
export const GET: RequestHandler = () => Response.json({ ok: true });
