// Starts a PDS on :2583 and a PLC directory on :2582, both in memory.
// Handles end in ".test". Everything is lost when this process stops.
//
//   npm run dev:net
//
// Then, in another terminal:
//
//   PDS_URL=http://localhost:2583 PLC_URL=http://localhost:2582 \
//   DEMO_PASSWORD=local-demo-password SIMULATE_DOWNSTREAM=1 npm run dev
import { TestNetworkNoAppView } from '@atproto/dev-env';

const network = await TestNetworkNoAppView.create({
	pds: { port: 2583, hostname: 'localhost', inviteRequired: false },
	plc: { port: 2582 }
});
console.log('PDS', network.pds.url);
console.log('PLC', network.plc.url);
console.log('READY');

const stop = async () => {
	await network.close();
	process.exit(0);
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
setInterval(() => {}, 1 << 30);
