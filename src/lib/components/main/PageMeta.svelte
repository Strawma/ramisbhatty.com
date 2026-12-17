<script lang="ts">
	import { page } from '$app/state';
	import { buildPageMeta, type PageMetaInput } from '#lib/seo.ts';

	type Props = Omit<PageMetaInput, 'pathname'>;

	let props: Props = $props();
	let meta = $derived(
		buildPageMeta({
			...props,
			pathname: page.url.pathname
		})
	);
</script>

<svelte:head>
	<title>{meta.documentTitle}</title>
	<meta name="description" content={meta.description} />
	{#if meta.robots}
		<meta name="robots" content={meta.robots} />
	{/if}
	{#if meta.includeSocial}
		<meta property="og:site_name" content={meta.siteName} />
		<meta property="og:type" content={meta.type} />
		<meta property="og:title" content={meta.socialTitle} />
		<meta property="og:description" content={meta.description} />
		<meta property="og:url" content={meta.url} />
		<meta property="og:locale" content={meta.locale} />
		{#if meta.image}
			<meta property="og:image" content={meta.image} />
			{#if meta.imageAlt}
				<meta property="og:image:alt" content={meta.imageAlt} />
			{/if}
		{/if}
		{#if meta.publishedTime}
			<meta property="article:published_time" content={meta.publishedTime} />
		{/if}
		{#if meta.modifiedTime}
			<meta property="article:modified_time" content={meta.modifiedTime} />
		{/if}
		{#each meta.tags as tag (tag)}
			<meta property="article:tag" content={tag} />
		{/each}
		<meta name="twitter:card" content={meta.twitterCard} />
		<meta name="twitter:title" content={meta.socialTitle} />
		<meta name="twitter:description" content={meta.description} />
		{#if meta.image}
			<meta name="twitter:image" content={meta.image} />
		{/if}
	{/if}
</svelte:head>
