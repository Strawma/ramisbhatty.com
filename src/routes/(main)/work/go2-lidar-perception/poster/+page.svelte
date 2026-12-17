<script lang="ts">
	import PageConnections from '#lib/components/main/PageConnections.svelte';
	import PageMeta from '#lib/components/main/PageMeta.svelte';
	import { pageContent } from '#lib/content.ts';

	let { data } = $props();
	const Content = pageContent['go2-poster'];
</script>

<PageMeta title={data.page.title} description={data.page.description} type="article" />

<article>
	<p class="font-mono text-sm text-neutral-500 dark:text-neutral-400">
		RESEARCH POSTER · AUGUST 2026
	</p>
	<h1>{data.page.title}</h1>
	<Content />
	<PageConnections related={data.connections.related} mentionedBy={data.connections.mentionedBy} />
</article>
