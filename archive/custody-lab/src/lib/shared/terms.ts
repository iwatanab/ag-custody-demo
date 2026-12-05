// The words on screen. Official terms come from the published docs; each entry
// names its source. Definitions are short paraphrases. See docs/terminology.md.

import type { StationId } from './types.ts';
import { NS } from './nsid.ts';

export interface TypeInfo {
	/** The generic word for this record type in this demo. */
	term: string;
	/** The part it plays in the grammar: thing, place, number, opinion and so on. */
	grammar: string;
	gloss: string;
}

export const TYPES: Record<string, TypeInfo> = {
	[NS.feature]: { term: 'Field', grammar: 'A thing', gloss: 'Something in the world that claims are about. Here: a field.' },
	[NS.location]: {
		term: 'Location',
		grammar: 'A place',
		gloss: 'Where something is. Here: a coarse public H3 cell, or a hash that seals a private boundary.'
	},
	[NS.activity]: {
		term: 'Field-season',
		grammar: 'Work in a period',
		gloss: 'Who did what, where and when. Here: one season on one field. This is the origin that later records point at.'
	},
	[NS.collection]: { term: 'Program', grammar: 'A list', gloss: 'A named list of records. Here: the field-seasons a data agent acts for.' },
	[NS.measurement]: { term: 'Measurement', grammar: 'A number', gloss: 'A value with a unit, a method and a period, about one or more records.' },
	[NS.evaluation]: { term: 'Evaluation', grammar: 'An opinion', gloss: 'A judgement by a named evaluator, optionally sealing the measurements it relied on.' },
	[NS.ack]: {
		term: 'Acknowledgement',
		grammar: 'Consent',
		gloss: 'A yes or no from one party about another record. It lives in the repo of the party who gives it.'
	},
	[NS.badgeDef]: { term: 'Badge definition', grammar: 'A kind of standing', gloss: 'Says what an award of this badge means and who may award it.' },
	[NS.badgeAward]: {
		term: 'Badge award',
		grammar: 'A standing fact',
		gloss: 'A fact with a validity window, stated by an issuer about an account or a record.'
	},
	[NS.badgeResponse]: { term: 'Badge response', grammar: 'Consent', gloss: 'The recipient accepts or rejects an award.' },
	[NS.issuance]: {
		term: 'Issuance',
		grammar: 'Movement of an attribute',
		gloss: 'A registry witnesses that a verified quantity exists for an origin.'
	},
	[NS.transfer]: {
		term: 'Transfer',
		grammar: 'Movement of an attribute',
		gloss: 'A sender states that goods, and the origins allocated to them, left its custody.'
	},
	[NS.transformation]: {
		term: 'Transformation',
		grammar: 'Movement of an attribute',
		gloss: 'A processor states what went in, with its origins, and what came out.'
	},
	[NS.retirement]: {
		term: 'Retirement',
		grammar: 'Movement of an attribute',
		gloss: 'A claimant uses up allocations under one named rulebook, so they cannot be claimed again.'
	}
};

export interface StationInfo {
	name: string;
	/** One line under the name on the map. */
	line: string;
	does: string;
	/** How this app observes the service. */
	observed: string;
	limit?: string;
	source: string;
}

export const STATIONS: Record<StationId, StationInfo> = {
	plc: {
		name: 'PLC directory',
		line: 'Maps each DID to its keys and its PDS',
		does: 'Stores the signed operations behind each did:plc identifier and serves the current DID document: the handle, the signing key and the address of the PDS.',
		observed: 'This app reads the directory\'s export of operations every few seconds, and fetches a DID document when you open one.',
		source: 'https://web.plc.directory/'
	},
	pds: {
		name: 'PDS',
		line: 'Hosts repos and signs their commits',
		does: 'A Personal Data Server hosts accounts. It holds each account\'s data repo and signing key, signs every commit, and emits an event for each change.',
		observed: 'This app subscribes to the PDS\'s own event stream (com.atproto.sync.subscribeRepos) and reads repos with listRepos, describeRepo and listRecords.',
		source: 'https://atproto.com/guides/glossary'
	},
	relay: {
		name: 'Relay',
		line: 'Merges every PDS into one firehose',
		does: 'Subscribes to every PDS it knows and re-emits their events as one stream, the firehose, giving each event its own seq number. It does not interpret records.',
		observed: 'This app subscribes to the Relay\'s firehose and matches each event to the PDS commit by repo DID and rev.',
		source: 'https://atproto.com/guides/glossary'
	},
	jetstream: {
		name: 'Jetstream',
		line: 'The same events as plain JSON',
		does: 'Reads the Relay\'s firehose and re-emits it as JSON. It is lighter to consume; the signatures and proofs are left behind.',
		observed: 'This app connects to Jetstream\'s /subscribe stream and matches events by repo DID and rev.',
		source: 'https://github.com/bluesky-social/jetstream'
	},
	tap: {
		name: 'Tap',
		line: 'Verifies, filters and backfills for one consumer',
		does: 'Reads the firehose, verifies what it reads, backfills repos from their PDS, keeps only the collections in its filters, and delivers events to one consumer that must acknowledge each of them.',
		observed: 'This app reads Tap\'s stats endpoints only.',
		limit: 'Tap delivers each event to a single consumer, and that consumer is Hyperindex, so this app does not connect to Tap\'s channel. The Tap hop is inferred: Tap\'s firehose cursor has passed the event\'s seq. Whether Tap kept the event depends on its collection filters, which only the next hop reveals.',
		source: 'https://github.com/bluesky-social/indigo/tree/main/cmd/tap'
	},
	hyperindex: {
		name: 'Hyperindex',
		line: 'Checks records against Lexicons and answers queries',
		does: 'Consumes Tap, checks each record against its Lexicon, stores it with a validation status, and answers GraphQL queries. It plays the part of an AppView: applications read from it.',
		observed: 'This app subscribes to the recordEvents GraphQL subscription and reads validation status with the records query.',
		source: 'https://github.com/GainForest/hyperindex'
	}
};

export interface GlossaryEntry {
	term: string;
	meaning: string;
	group: 'AT Protocol' | 'Jetstream' | 'Tap' | 'Hyperindex' | 'Hypercerts' | 'This project';
	source: string;
}

const AT = 'https://atproto.com/guides/glossary';

export const GLOSSARY: GlossaryEntry[] = [
	{ group: 'AT Protocol', term: 'PDS (Personal Data Server)', meaning: 'Hosts accounts: each account\'s data repo and signing key.', source: AT },
	{ group: 'AT Protocol', term: 'Data repo', meaning: 'The public dataset of one account: collections of records, plus blobs.', source: 'https://atproto.com/specs/repository' },
	{ group: 'AT Protocol', term: 'Collection', meaning: 'A set of records in a repo, named by an NSID.', source: 'https://atproto.com/specs/repository' },
	{ group: 'AT Protocol', term: 'Record', meaning: 'A JSON document in a collection. Its $type names the Lexicon it follows.', source: 'https://atproto.com/specs/repository' },
	{ group: 'AT Protocol', term: 'Record key (rkey)', meaning: 'The name of a record inside its collection.', source: 'https://atproto.com/specs/record-key' },
	{ group: 'AT Protocol', term: 'TID', meaning: 'A timestamp-based identifier, used for record keys and for rev.', source: 'https://atproto.com/specs/tid' },
	{ group: 'AT Protocol', term: 'CID', meaning: 'A hash of content. A record\'s CID names one exact version of it.', source: 'https://atproto.com/specs/data-model' },
	{ group: 'AT Protocol', term: 'AT-URI', meaning: 'The at:// address of a repo, a collection or a record.', source: 'https://atproto.com/specs/at-uri-scheme' },
	{ group: 'AT Protocol', term: 'Strong reference', meaning: 'A reference that carries both the AT-URI and the CID (com.atproto.repo.strongRef). This demo calls it a seal: if the target changes, the CID no longer matches.', source: 'https://atproto.com/specs/data-model' },
	{ group: 'AT Protocol', term: 'Commit', meaning: 'A signed update to a repo. Each commit carries a new rev.', source: 'https://atproto.com/specs/repository' },
	{ group: 'AT Protocol', term: 'rev', meaning: 'The revision of a repo after a commit, in TID format.', source: 'https://atproto.com/specs/repository' },
	{ group: 'AT Protocol', term: 'DID', meaning: 'The permanent identifier of an account, such as did:plc:… It stays the same if the account moves to another PDS.', source: 'https://atproto.com/specs/did' },
	{ group: 'AT Protocol', term: 'DID document', meaning: 'What a DID resolves to: the handle, the signing key and the PDS address.', source: 'https://atproto.com/specs/did' },
	{ group: 'AT Protocol', term: 'PLC directory', meaning: 'The service that stores did:plc operations and serves DID documents.', source: 'https://web.plc.directory/' },
	{ group: 'AT Protocol', term: 'Handle', meaning: 'A domain name that points at a DID. Readable, and changeable.', source: 'https://atproto.com/specs/handle' },
	{ group: 'AT Protocol', term: 'Lexicon', meaning: 'The schema language for records and APIs.', source: 'https://atproto.com/specs/lexicon' },
	{ group: 'AT Protocol', term: 'NSID', meaning: 'The reverse-DNS name of a Lexicon, such as org.hypercerts.claim.activity.', source: 'https://atproto.com/specs/nsid' },
	{ group: 'AT Protocol', term: 'XRPC', meaning: 'The HTTP API convention. Methods are named by NSID, such as com.atproto.repo.createRecord.', source: 'https://atproto.com/specs/xrpc' },
	{ group: 'AT Protocol', term: 'Relay', meaning: 'Syncs repos from PDSes and produces a firehose of change events.', source: AT },
	{ group: 'AT Protocol', term: 'Firehose', meaning: 'The event stream com.atproto.sync.subscribeRepos.', source: 'https://atproto.com/specs/sync' },
	{ group: 'AT Protocol', term: '#commit, #identity, #account', meaning: 'Message types on the firehose: a repo changed, a handle or DID document changed, an account\'s hosting status changed.', source: 'https://atproto.com/specs/sync' },
	{ group: 'AT Protocol', term: 'seq', meaning: 'The sequence number a service gives each event on its stream.', source: 'https://atproto.com/specs/event-stream' },
	{ group: 'AT Protocol', term: 'AppView', meaning: 'An application that aggregates network data into its own view. Hyperindex plays this part here.', source: AT },
	{ group: 'AT Protocol', term: 'Atmosphere', meaning: 'The ecosystem around the AT Protocol. This network is closed, so the app says "network".', source: AT },
	{ group: 'Jetstream', term: 'Jetstream', meaning: 'A service that turns the firehose into JSON events.', source: 'https://github.com/bluesky-social/jetstream' },
	{ group: 'Jetstream', term: 'time_us', meaning: 'Event time in microseconds. It is also the cursor.', source: 'https://github.com/bluesky-social/jetstream' },
	{ group: 'Tap', term: 'Tap', meaning: 'Handles the firehose connection, verification, backfill and filtering, and delivers events to a consumer.', source: 'https://github.com/bluesky-social/indigo/tree/main/cmd/tap' },
	{ group: 'Tap', term: 'Backfill', meaning: 'Fetching a repo\'s full history from its PDS when Tap starts tracking it.', source: 'https://github.com/bluesky-social/indigo/tree/main/cmd/tap' },
	{ group: 'Tap', term: 'Collection filters', meaning: 'The NSID patterns Tap lets through.', source: 'https://github.com/bluesky-social/indigo/tree/main/cmd/tap' },
	{ group: 'Tap', term: 'Outbox', meaning: 'Events waiting to be delivered to the consumer.', source: 'https://github.com/bluesky-social/indigo/tree/main/cmd/tap' },
	{ group: 'Tap', term: 'Ack', meaning: 'The consumer\'s confirmation that it processed an event.', source: 'https://github.com/bluesky-social/indigo/tree/main/cmd/tap' },
	{ group: 'Tap', term: 'Cursor', meaning: 'Tap\'s position on the firehose.', source: 'https://github.com/bluesky-social/indigo/tree/main/cmd/tap' },
	{ group: 'Hyperindex', term: 'Hyperindex', meaning: 'The indexer for Hypercerts records. It stores them and serves GraphQL.', source: 'https://github.com/GainForest/hyperindex' },
	{ group: 'Hyperindex', term: 'Validation status', meaning: 'valid, invalid, unknown_schema, validation_error or unvalidated.', source: 'https://github.com/GainForest/hyperindex' },
	{ group: 'Hyperindex', term: 'recordEvents', meaning: 'The GraphQL subscription that fires when a record is created, updated or deleted.', source: 'https://github.com/GainForest/hyperindex' },
	{ group: 'Hypercerts', term: 'Hypercerts Lexicons', meaning: 'The record types under org.hypercerts.* and app.certified.*, from the @hypercerts-org/lexicon package.', source: 'https://www.npmjs.com/package/@hypercerts-org/lexicon' },
	{ group: 'This project', term: 'com.marnalun.custody.*', meaning: 'Five record types this project defines for the movement of an attribute: issuance, transfer, transformation, retirement and shared shapes. They are not a standard, and the interface marks them as custom.', source: 'lexicons/com/marnalun/custody' },
	{ group: 'This project', term: 'Seal', meaning: 'This demo\'s word for a strong reference. Intact: the target still has the CID that was signed. Broken: the target changed afterwards.', source: 'https://atproto.com/specs/data-model' },
	{ group: 'This project', term: 'Origin', meaning: 'One field-season. Quantities are issued for it, allocated to shipments and used up by retirements.', source: 'docs/design.md' }
];

/** How long a hop may take before the map reports it as not seen. */
export const STUCK_AFTER_MS = 8000;
