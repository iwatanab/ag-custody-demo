// Types shared by the server and the browser.

export type StationId = 'plc' | 'pds' | 'relay' | 'jetstream' | 'tap' | 'hyperindex';

export type RoleId =
	| 'farm'
	| 'agent'
	| 'clearinghouse'
	| 'accreditor'
	| 'verifier'
	| 'registry'
	| 'aggregator'
	| 'processor'
	| 'brand';

/** How this app came to know that a service handled an event. */
export type How =
	| 'observed' // the service told us itself
	| 'inferred' // deduced from a number the service publishes (Tap's cursor)
	| 'implied' // a service further down the line has it, so this one must have passed it on
	| 'simulated'; // local development stand-in, not a real service

export interface Sighting {
	/** Milliseconds since the epoch, when this app's server observed the hop. */
	at: number;
	how: How;
	/** Sequence number the service gave the event on its firehose. */
	seq?: number;
	/** Jetstream's `time_us`. */
	timeUs?: number;
	/** Hyperindex validation status. */
	status?: string;
	error?: string;
	note?: string;
}

export interface Origin {
	/** Cast key of the account that signed through this app. */
	actor: string;
	at: number;
	via: 'app' | 'storyline';
}

export interface NetEvent {
	id: string;
	kind: 'commit' | 'identity' | 'account' | 'plc';
	did: string;
	/** When the first service reported it. */
	at: number;
	rev?: string;
	op?: 'create' | 'update' | 'delete';
	collection?: string;
	rkey?: string;
	uri?: string;
	cid?: string;
	/** CID of the signed repo commit that carried this operation. */
	commit?: string;
	/** The time the event itself carries, set by the PDS. */
	time?: string;
	handle?: string;
	active?: boolean;
	status?: string;
	/** For PLC operations: the operation type and its CID in the directory's log. */
	plc?: { type: string; cid: string; createdAt: string };
	origin?: Origin;
	sightings: Partial<Record<StationId, Sighting>>;
}

export interface Indexed {
	at: number;
	how: How;
	status?: string;
	error?: string;
}

export interface RecordRow {
	uri: string;
	did: string;
	collection: string;
	rkey: string;
	cid: string;
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	value: any;
	rev?: string;
	/** When the hub learned of this version. */
	seenAt: number;
	/** What the index says about this exact version, if anything. */
	indexed?: Indexed | null;
	/** Earlier versions seen during this session, oldest first. */
	versions?: { cid: string; rev?: string; at: number }[];
}

export interface Account {
	did: string;
	handle: string;
	active: boolean;
	rev?: string;
	/** Cast key, when this is one of the demo accounts. */
	key?: string;
	role?: RoleId;
	about?: string;
	/** True when the server holds a demo session and can sign as this account. */
	session: boolean;
}

export interface Fact {
	key: string;
	label: string;
	value: string | number;
	/** The endpoint or stream the value came from. */
	source: string;
	at: number;
}

export interface StationState {
	id: StationId;
	configured: boolean;
	simulated: boolean;
	/** Public address, never with credentials. */
	url?: string;
	/** null until the first check completes. */
	reachable: boolean | null;
	since?: number;
	heard?: number;
	note?: string;
	facts: Fact[];
}

export interface Network {
	name: string;
	handleDomain: string;
	readOnly: boolean;
	simulated: boolean;
	/** True when the server has a demo password and can create and use the demo accounts. */
	canSign: boolean;
	gated: boolean;
	startedAt: number;
	/** Set once the first read of every repo has finished. */
	loaded: boolean;
}

export interface CastMember {
	key: string;
	prefix: string;
	about: string;
	role: RoleId;
	handle: string;
	did?: string;
	session: boolean;
}

export interface StoryStep {
	key: string;
	actor: string;
	title: string;
	collection: string;
	part: number;
	status: 'published' | 'changed' | 'next' | 'waiting';
	uri?: string;
}

export interface StorylineState {
	cast: CastMember[];
	parts: string[];
	steps: StoryStep[];
	accountsReady: boolean;
	/** The record the next statement will publish, with every reference filled in. */
	preview?: { key: string; collection: string; rkey?: string; record: unknown } | null;
	running: boolean;
	busy: null | 'setup' | 'publish' | 'reset';
	error?: string;
}

export interface Snapshot {
	network: Network;
	stations: Record<StationId, StationState>;
	accounts: Account[];
	records: RecordRow[];
	events: NetEvent[];
	presence: Record<string, number>;
	storyline: StorylineState;
}

/** Messages on the server-sent event stream. */
export type Wire =
	| ({ t: 'snapshot' } & Snapshot)
	| { t: 'network'; network: Network }
	| { t: 'station'; station: StationState }
	| { t: 'account'; account: Account }
	| { t: 'record'; record: RecordRow }
	| { t: 'gone'; uri: string }
	| { t: 'event'; event: NetEvent }
	| { t: 'sighting'; id: string; station: StationId; sighting: Sighting }
	| { t: 'origin'; id: string; origin: Origin }
	| { t: 'presence'; presence: Record<string, number> }
	| { t: 'storyline'; storyline: StorylineState };

export interface WriteRequest {
	actor: string;
	op: 'create' | 'put' | 'delete';
	collection: string;
	rkey?: string;
	record?: Record<string, unknown>;
}

export interface WriteResult {
	uri: string;
	cid?: string;
	rev?: string;
	eventId?: string;
}

export const STATION_ORDER: StationId[] = ['plc', 'pds', 'relay', 'jetstream', 'tap', 'hyperindex'];
