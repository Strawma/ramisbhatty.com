<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';
	import { buildCanonicalUrl } from '#lib/seo.ts';

	let { children } = $props();
	let canonicalUrl = $derived(buildCanonicalUrl(page.url.pathname));
</script>

<svelte:head>
	{#if !page.error}
		<link rel="canonical" href={canonicalUrl} />
	{/if}
</svelte:head>

{@render children()}
