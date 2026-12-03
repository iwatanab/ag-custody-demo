// Starts every adapter once per server process.

import { config } from './config.ts';
import { hub } from './hub.ts';
import { signInExisting } from './sessions.ts';
import { refreshIndex, startHyperindex } from './sources/hyperindex.ts';
import { startJetstream } from './sources/jetstream.ts';
import { onPdsRead, startPds } from './sources/pds.ts';
import { startPlc } from './sources/plc.ts';
import { startRelay } from './sources/relay.ts';
import { startStandin } from './sources/standin.ts';
import { startTap } from './sources/tap.ts';
import { refreshStoryline } from './storyline.ts';

const g = globalThis as unknown as { __custodyBooted?: boolean };

export function boot(): void {
	if (g.__custodyBooted) return;
	g.__custodyBooted = true;

	const on = (v: string) => (v ? 'set' : 'not set');
	console.log(
		`Custody Lab starting. PDS ${config.pdsUrl}; PLC ${on(config.plcUrl)}; Relay ${on(config.relayUrl)}; Jetstream ${on(config.jetstreamUrl)}; ` +
			`Tap ${on(config.tapUrl)}; Hyperindex ${on(config.hyperindexUrl)}; demo password ${on(config.demoPassword)}; access code ${on(config.accessCode)}` +
			`${config.readOnly ? '; READ-ONLY' : ''}${config.simulate ? '; SIMULATED downstream hops' : ''}`
	);
	if (!config.accessCode && !config.readOnly && config.demoPassword && !/localhost|127\.0\.0\.1/.test(config.pdsUrl)) {
		console.warn('ACCESS_CODE is not set: anyone who can reach this app can sign records as the demo accounts.');
	}

	// Open event streams and the adapters' timers would keep the process alive after
	// the host asks it to stop. Close the streams, then leave.
	const leave = () => {
		hub.shutdown();
		setTimeout(() => process.exit(0), 500);
	};
	process.once('SIGTERM', leave);
	process.once('SIGINT', leave);

	hub.onRecords(refreshStoryline);
	onPdsRead(() => {
		signInExisting().then(refreshStoryline, refreshStoryline);
		refreshIndex();
	});

	startPds();
	startPlc();
	if (config.simulate) {
		startStandin();
	} else {
		startRelay();
		startJetstream();
		startTap();
		startHyperindex();
	}
	refreshStoryline();
}
