<script lang="ts">
	import { asset } from '$app/paths';
	import PageMeta from '#lib/components/main/PageMeta.svelte';
	import { contact, documents } from '#lib/data/config.ts';
	import { pageContent } from '#lib/content.ts';

	let { data } = $props();
	const Content = pageContent.cv;
</script>

<PageMeta title={data.page.title} description={data.page.description} type="website" />

<header
	class="not-prose border-b border-neutral-300 pb-8 text-center text-neutral-900 dark:border-neutral-800 dark:text-neutral-100 print:pb-3"
>
	<h1 class="text-4xl font-semibold tracking-tight sm:text-5xl print:text-2xl">Ramis Bhatty</h1>
	<p class="mt-5 flex flex-wrap justify-center gap-x-4 gap-y-2 text-sm print:mt-2 print:text-xs">
		<a href="mailto:{contact.email}">{contact.email}</a>
		<a class="break-words" href={contact.github} rel="external"> github.com/Strawma </a>
		<a class="break-words" href={contact.linkedin} rel="external"> linkedin.com/in/ramis-bhatty </a>
		<a class="print:hidden" href={asset(documents.cv)} download> Download PDF </a>
	</p>
</header>

<section class="not-prose text-neutral-900 dark:text-neutral-100">
	<h2>Profile</h2>
	<p
		class="text-base leading-7 text-neutral-700 dark:text-neutral-300 print:text-sm print:leading-5"
	>
		{data.page.introduction}
	</p>
</section>

<div>
	<Content />
</div>
