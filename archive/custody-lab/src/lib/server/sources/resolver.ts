// The firehose library asks for a DID resolver so it can attach the DID
// document to #identity events. This one reads the network's own PLC
// directory with a plain request, so it works with http:// in local
// development as well as https:// in production. Signatures are not checked
// here: this app watches the network, it is not a relying party.

import type { FirehoseOptions } from '@atproto/sync';
import { config } from '../config.ts';
import { getJson } from '../xrpc.ts';

export async function didDocument(did: string): Promise<unknown | null> {
	try {
		if (did.startsWith('did:plc:') && config.plcUrl) return await getJson(`${config.plcUrl}/${did}`);
		if (did.startsWith('did:web:')) return await getJson(`https://${decodeURIComponent(did.slice(8))}/.well-known/did.json`);
	} catch {
		// Unresolvable right now.
	}
	return null;
}

export const resolver = {
	did: { resolve: didDocument },
	handle: { resolve: async () => undefined }
} as unknown as FirehoseOptions['idResolver'];
