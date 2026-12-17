<script lang="ts">
	import PageConnections from '#lib/components/main/PageConnections.svelte';
	import PageMeta from '#lib/components/main/PageMeta.svelte';
	import { experienceContent } from '#lib/content.ts';

	let { data } = $props();
	let Content = $derived(experienceContent[data.experience.slug]);
</script>

<PageMeta
	title={`${data.experience.role}, ${data.experience.organisation}`}
	description={data.experience.summary}
	type="article"
	updatedAt={data.experience.updatedAt}
	robots={data.experience.status === 'draft' ? 'noindex, nofollow' : undefined}
/>

<article>
	<header
		class="not-prose border-b border-neutral-300 pb-8 text-neutral-900 dark:border-neutral-800 dark:text-neutral-100"
	>
		<p class="font-mono text-sm text-neutral-500 dark:text-neutral-400">
			/WORK/EXPERIENCE/{data.experience.slug.toUpperCase()}
		</p>
		{#if data.experience.status === 'draft'}
			<p
				class="mt-4 inline-block border border-amber-600 px-2 py-1 text-xs text-amber-800 dark:border-amber-500 dark:text-amber-300"
			>
				LOCAL DRAFT
			</p>
		{/if}
		<h1 class="mt-4 text-4xl font-semibold tracking-tight">{data.experience.role}</h1>
		<p class="mt-3 font-mono text-sm text-neutral-500 dark:text-neutral-400">
			{data.experience.organisation} · {data.experience.period}
		</p>
		<p class="mt-5 text-lg leading-8 text-neutral-700 dark:text-neutral-300">
			{data.experience.summary}
		</p>
	</header>

	<div class="mt-8 space-y-8"><Content /></div>
	<PageConnections related={data.connections.related} mentionedBy={data.connections.mentionedBy} />
</article>
