import tailwindcss from '@tailwindcss/vite';
import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import { mdsvex } from 'mdsvex';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

const buildTimestamp = new Date().toISOString();

export default defineConfig({
	define: {
		__BUILD_TIMESTAMP__: JSON.stringify(buildTimestamp)
	},
	plugins: [
		tailwindcss(),
		mdsvex({ extensions: ['.md'] }),
		sveltekit({
			extensions: ['.svelte', '.md'],
			preprocess: [vitePreprocess()],
			csrf: {
				trustedOrigins: ['https://ramisbhatty.com', 'https://www.ramisbhatty.com']
			},
			adapter: adapter(
				process.env.BOOKCLUB_E2E_PERSIST_DIR
					? {
							persistState: { path: process.env.BOOKCLUB_E2E_PERSIST_DIR },
							remoteBindings: false
						}
					: undefined
			)
		})
	]
});
