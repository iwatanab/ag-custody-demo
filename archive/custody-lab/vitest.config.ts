import { defineConfig } from 'vitest/config';

// The shared logic is plain TypeScript, so its tests do not need the SvelteKit plugin.
export default defineConfig({
	test: { include: ['tests/**/*.test.ts'], environment: 'node' }
});
