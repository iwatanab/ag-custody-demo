// Each user type's own lists: what a farm sees is its fields and its grain, what
// a registry sees is what it issued and what is being retired. Pure functions
// over the records, so one list component can draw them all.

import type { Account } from './types.ts';
import type { Offer, Task } from './tasks.ts';
import type { World } from './world.ts';

export interface Mark {
	label: string;
	tone: 'ok' | 'warn' | 'stop' | 'idle';
}

export interface Row {
	key: string;
	title: string;
	lines: string[];
	marks: Mark[];
	uri?: string;
	offers: Offer[];
}

export interface Section {
	title: string;
	hint?: string;
	empty: string;
	rows: Row[];
}

const fmt = (n: number) => n.toLocaleString('en-US');
const day = (s?: string) => (s ? s.slice(0, 10) : '?');
const yes = (label: string): Mark => ({ label: `✓ ${label}`, tone: 'ok' });
const no = (label: string): Mark => ({ label: `… ${label}`, tone: 'idle' });
const bad = (label: string): Mark => ({ label: `! ${label}`, tone: 'stop' });

export function workSections(world: World, me: Account, tab: string, tasks: Task[]): Section[] {
	const h = world.handle;
	const mine = tasks.filter((t) => t.did === me.did);
	const offersFor = (uri: string | undefined, prefix?: string) =>
		mine.filter((t) => t.subject === uri && (!prefix || t.id.startsWith(prefix))).flatMap((t) => t.offers);

	const seasonMarks = (o: World['origins'][number]): Mark[] => [
		o.enrolments.length ? (o.enrolments.every((e) => e.ack) ? yes('enrolled') : no('enrolment to confirm')) : no('not in a program'),
		o.harvest ? yes(`harvest ${fmt(o.harvested)} ${o.unit}`) : no('no harvest'),
		o.score ? yes(`score ${o.score.value?.value}`) : no('no score'),
		o.verification ? (o.verificationBroken.length ? bad('verification seal broken') : yes('verified')) : no('not verified'),
		o.issuance ? yes(`issued ${fmt(o.issued)}`) : no('not issued')
	];

	const fieldRow = (f: World['fields'][number], withOwner: boolean): Row => {
		const others = world.fields.filter((x) => x.uri !== f.uri && x.cell && x.cell === f.cell);
		return {
			key: f.uri,
			title: withOwner ? `${f.title} (${h(f.owner)})` : f.title,
			uri: f.uri,
			lines: [
				f.cell ? `Public cell ${f.cell}` : 'No public location',
				f.boundary ? `Boundary sealed. ${f.boundary.authority.split('.')[0]} holds the document.` : 'Boundary not sealed',
				...(others.length ? [`Shares its public cell with ${others.map((x) => x.title).join(', ')}`] : [])
			],
			marks: [
				f.award
					? yes(`exclusive until ${day(f.award.validUntil)}`)
					: f.conflict
						? bad('conflict reported')
						: no('no exclusivity decision')
			],
			offers: offersFor(f.uri)
		};
	};

	const holdings = (): Section => ({
		title: 'What you hold',
		hint: 'Worked out from the records: received, minus passed on, minus used up.',
		empty: 'You hold no origin. Grain arrives with its origins when you confirm a shipment.',
		rows: world.balances
			.filter((b) => b.did === me.did)
			.map((b) => ({
				key: b.origin,
				title: world.origin(b.origin)?.title ?? 'An origin that is not in view',
				uri: b.origin,
				lines: [`Received ${fmt(b.inbound)}, passed on ${fmt(b.outbound)}, used up ${fmt(b.retired)} ${b.unit}`],
				marks: [
					b.balance > 0
						? { label: `holds ${fmt(b.balance)} ${b.unit}`, tone: 'ok' as const }
						: b.balance < 0
							? bad(`over-allocated by ${fmt(-b.balance)} ${b.unit}`)
							: { label: 'none left', tone: 'idle' as const }
				],
				offers: offersFor(b.origin, 'hold:')
			}))
	});

	const shipments = (): Section[] => [
		{
			title: 'Sent to you',
			empty: 'Nothing has been shipped to you.',
			rows: world.transfers
				.filter((t) => t.to === me.did)
				.map((t) => ({
					key: t.uri,
					title: `${fmt(t.qty)} ${t.unit} of ${t.commodity} from ${h(t.from)}`,
					uri: t.uri,
					lines: t.allocations.length
						? [`Carrying ${t.allocations.map((a) => `${fmt(a.qty)} of ${world.origin(a.origin)?.short ?? 'an origin'}`).join(' and ')}`]
						: ['No origin allocated'],
					marks: [t.state === 'received' ? yes('you confirmed') : t.state === 'refused' ? bad('you refused') : no('to confirm')],
					offers: offersFor(t.uri)
				}))
		},
		{
			title: 'Sent by you',
			empty: 'You have not shipped anything.',
			rows: world.transfers
				.filter((t) => t.from === me.did)
				.map((t) => ({
					key: t.uri,
					title: `${fmt(t.qty)} ${t.unit} of ${t.commodity} to ${h(t.to)}`,
					uri: t.uri,
					lines: t.allocations.length
						? [`Carrying ${t.allocations.map((a) => `${fmt(a.qty)} of ${world.origin(a.origin)?.short ?? 'an origin'}`).join(' and ')}`]
						: ['No origin allocated'],
					marks: [t.state === 'received' ? yes('received') : t.state === 'refused' ? bad('refused') : no('awaiting receipt')],
					offers: []
				}))
		}
	];

	const claims = (): Section => ({
		title: 'Your retirements',
		hint: 'A retirement counts only once the registry that issued the origin witnesses it.',
		empty: 'You have retired nothing.',
		rows: world.retirements
			.filter((r) => r.by === me.did)
			.map((r) => ({
				key: r.uri,
				title: `${r.lines.map((l) => `${fmt(l.qty)} of ${world.origin(l.origin)?.short ?? 'an origin'}`).join(', ')} under ${r.regime}`,
				uri: r.uri,
				lines: r.lines.filter((l) => l.comment).map((l) => `Registry: ${l.comment}`),
				marks: r.lines.map((l) => (l.status === 'witnessed' ? yes('witnessed') : l.status === 'rejected' ? bad('rejected') : no('awaiting witness'))),
				offers: []
			}))
	});

	switch (`${me.role}/${tab}`) {
		case 'farm/fields':
			return [
				{
					title: 'Your fields',
					empty: 'You have published no field. Start with its public location.',
					rows: world.fields.filter((f) => f.owner === me.did).map((f) => fieldRow(f, false))
				},
				{
					title: 'Your seasons',
					hint: 'Each season is an origin. Everything later points back at it.',
					empty: 'No season yet. Publish a field, then start a season on it.',
					rows: world.origins
						.filter((o) => o.owner === me.did)
						.map((o) => ({
							key: o.uri,
							title: o.title,
							uri: o.uri,
							lines: [`${day(o.start)} to ${day(o.end)}`],
							marks: seasonMarks(o),
							offers: offersFor(o.uri)
						}))
				}
			];
		case 'farm/grain':
			return [holdings(), shipments()[1]];
		case 'aggregator/grain':
			return [holdings(), ...shipments()];
		case 'processor/grain':
			return [
				holdings(),
				...shipments(),
				{
					title: 'Your runs',
					empty: 'No run recorded.',
					rows: world.runs
						.filter((r) => r.by === me.did)
						.map((r) => ({
							key: r.uri,
							title: r.process,
							uri: r.uri,
							lines: [
								`In: ${r.inputs.map((a) => `${fmt(a.qty)} ${a.unit} of ${world.origin(a.origin)?.short ?? 'an origin'}`).join(', ')}`,
								`Out: ${r.outputs.map((o) => `${fmt(o.qty)} ${o.unit} of ${o.commodity}`).join(', ')}`
							],
							marks: [],
							offers: []
						}))
				}
			];
		case 'brand/grain':
			return [holdings(), shipments()[0]];
		case 'processor/claims':
		case 'brand/claims':
			return [claims()];
		case 'agent/seasons': {
			const programs = world.programs.filter((p) => p.owner === me.did);
			return [
				{
					title: 'Your programs',
					empty: 'You have opened no program.',
					rows: programs.map((p) => {
						const items = p.items.map((u) => world.origin(u));
						const ok = items.filter((o) => o?.enrolments.some((e) => e.program.uri === p.uri && e.ack?.value?.acknowledged === true)).length;
						return {
							key: p.uri,
							title: p.title,
							uri: p.uri,
							lines: [`Lists ${p.items.length} field-season(s)`],
							marks: [ok === p.items.length ? yes('every farm consented') : no(`${ok} of ${p.items.length} farms consented`)],
							offers: []
						};
					})
				},
				{
					title: 'Field-seasons you act for',
					hint: 'You may publish for a season only after its farm confirms enrolment.',
					empty: 'No season names you as its data agent.',
					rows: world.origins
						.filter((o) => o.enrolments.some((e) => e.program.owner === me.did))
						.map((o) => ({
							key: o.uri,
							title: `${o.title} (${h(o.owner)})`,
							uri: o.uri,
							lines: [`${day(o.start)} to ${day(o.end)}`],
							marks: seasonMarks(o),
							offers: offersFor(o.uri)
						}))
				}
			];
		}
		case 'clearinghouse/fields':
			return [
				{
					title: 'Fields on the network',
					hint: 'You hold the boundaries. The network sees only your decision.',
					empty: 'No field is published yet.',
					rows: world.fields.map((f) => fieldRow(f, true))
				},
				{
					title: 'Badges you define',
					empty: 'You have defined no badge. An award needs one to point at.',
					rows: world.definitions
						.filter((d) => d.did === me.did)
						.map((d) => ({ key: d.uri, title: String(d.value?.title ?? ''), uri: d.uri, lines: [String(d.value?.badgeType ?? '')], marks: [], offers: [] }))
				}
			];
		case 'accreditor/awards':
			return [
				{
					title: 'Badges you define',
					empty: 'You have defined no badge. An award needs one to point at.',
					rows: world.definitions
						.filter((d) => d.did === me.did)
						.map((d) => ({ key: d.uri, title: String(d.value?.title ?? ''), uri: d.uri, lines: [String(d.value?.badgeType ?? '')], marks: [], offers: [] }))
				},
				{
					title: 'Accreditations you awarded',
					empty: 'You have accredited nobody.',
					rows: world.awards
						.filter((a) => a.by === me.did)
						.map((a) => ({
							key: a.uri,
							title: `${a.title}: ${a.subjectDid ? h(a.subjectDid) : 'a record'}`,
							uri: a.uri,
							lines: [`Valid ${day(a.validFrom)} to ${day(a.validUntil)}`],
							marks: [
								a.valid ? yes('valid today') : bad('not valid today'),
								a.response ? (a.response.value?.response === 'accepted' ? yes('accepted') : bad('rejected')) : no('no response yet')
							],
							offers: []
						}))
				}
			];
		case 'verifier/verifications':
			return [
				{
					title: 'Your standing',
					hint: 'Your statements count only while you hold a valid accreditation.',
					empty: 'Nobody has accredited you. Your verification statements will be flagged.',
					rows: world.awards
						.filter((a) => a.subjectDid === me.did)
						.map((a) => ({
							key: a.uri,
							title: `${a.title}, from ${h(a.by)}`,
							uri: a.uri,
							lines: [`Valid ${day(a.validFrom)} to ${day(a.validUntil)}`],
							marks: [a.valid ? yes('valid today') : bad('not valid today'), a.response ? yes('you accepted') : no('to accept')],
							offers: offersFor(a.uri)
						}))
				},
				{
					title: 'Field-seasons',
					empty: 'No field-season has both a harvest and a score yet.',
					rows: world.origins
						.filter((o) => o.harvest && o.score)
						.map((o) => ({
							key: o.uri,
							title: `${o.title} (${h(o.owner)})`,
							uri: o.uri,
							lines: [`Harvest ${fmt(o.harvested)} ${o.unit}; score ${o.score?.value?.value} ${o.score?.value?.unit}`],
							marks: [
								o.verification
									? o.verificationBroken.length
										? bad('a measurement changed after you verified')
										: yes(`verified by ${h(o.verification.did)}`)
									: no('to verify')
							],
							offers: offersFor(o.uri, 'verify:')
						}))
				}
			];
		case 'registry/issued':
			return [
				{
					title: 'Waiting for issuance',
					empty: 'No verified field-season is waiting.',
					rows: mine
						.filter((t) => t.id.startsWith('issue:'))
						.map((t) => ({
							key: t.id,
							title: t.title,
							uri: t.subject,
							lines: [t.why],
							marks: [t.kind === 'blocked' ? bad('blocked') : no('ready')],
							offers: t.offers
						}))
				},
				{
					title: 'Issued by you',
					empty: 'You have issued nothing.',
					rows: world.origins
						.filter((o) => o.issuance?.did === me.did)
						.map((o) => ({
							key: o.issuance!.uri,
							title: `${o.short}: ${fmt(o.issued)} ${o.unit}`,
							uri: o.issuance!.uri,
							lines: [`Serial ${o.issuance!.value?.serial ?? 'none'}`, `${fmt(o.retired)} retired, ${fmt(o.outstanding)} outstanding`],
							marks: [
								o.issuanceBroken.length ? bad(`seal broken: ${o.issuanceBroken.map((s) => s.path).join(', ')}`) : yes('seals intact'),
								o.outstanding > 0 ? { label: 'outstanding', tone: 'idle' as const } : yes('fully retired')
							],
							offers: []
						}))
				}
			];
		case 'registry/claims':
			return [
				{
					title: 'Retirements of what you issued',
					hint: 'Your witness is what stops one quantity being claimed twice.',
					empty: 'Nobody has retired anything you issued.',
					rows: world.retirements
						.filter((r) => r.lines.some((l) => world.origin(l.origin)?.issuance?.did === me.did))
						.map((r) => ({
							key: r.uri,
							title: `${h(r.by)}: ${r.lines.map((l) => `${fmt(l.qty)} of ${world.origin(l.origin)?.short ?? 'an origin'}`).join(', ')} under ${r.regime}`,
							uri: r.uri,
							lines: r.lines.filter((l) => l.comment).map((l) => `You said: ${l.comment}`),
							marks: r.lines.map((l) => (l.status === 'witnessed' ? yes('witnessed') : l.status === 'rejected' ? bad('rejected') : no('to decide'))),
							offers: offersFor(r.uri)
						}))
				}
			];
		default:
			return [];
	}
}
