// Records arrive from the firehose as decoded DAG-CBOR. This turns them into
// the JSON form used everywhere else: links as {$link}, bytes as {$bytes}.

export function toJson(v: unknown): unknown {
	if (v === null || typeof v !== 'object') return v;
	if (v instanceof Uint8Array) return { $bytes: Buffer.from(v).toString('base64').replace(/=+$/, '') };
	if (Array.isArray(v)) return v.map(toJson);
	const o = v as Record<string, unknown>;
	// A CID: multiformats marks its instances with a self-reference.
	if ('asCID' in o || (typeof o.code === 'number' && typeof o.version === 'number' && 'multihash' in o)) return { $link: String(o) };
	// A blob reference object.
	if (o.ref && typeof o.mimeType === 'string' && typeof o.size === 'number' && !('$type' in o && o.$type !== 'blob')) {
		return { $type: 'blob', ref: toJson(o.ref), mimeType: o.mimeType, size: o.size };
	}
	const out: Record<string, unknown> = {};
	for (const [k, x] of Object.entries(o)) if (x !== undefined) out[k] = toJson(x);
	return out;
}
