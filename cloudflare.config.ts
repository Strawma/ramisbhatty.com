import { bindings, defineConfig } from 'cf/config';

export default defineConfig(({ isPreview, mode }) => {
	const preview = isPreview || mode === 'preview';

	return {
		worker: {
			name: preview ? 'ramisbhatty-com-preview' : 'ramisbhatty-com',
			compatibilityDate: '2026-07-14',
			compatibilityFlags: ['nodejs_compat'],
			workersDev: preview,
			previewUrls: preview,
			env: {
				TURNSTILE_SITE_KEY: bindings.text('0x4AAAAAAD1P2yjd-DIq4C1i'),
				...(preview
					? {}
					: {
							BOOKCLUB_DB: bindings.d1({
								id: '17f73704-9818-4f07-a92b-d52caab3ab53',
								name: 'ramis-bookclub'
							})
						})
			}
		}
	};
});
