<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import PageMeta from '#lib/components/main/PageMeta.svelte';
	import { hasPublishedBlogPosts } from '#lib/content.ts';
	import { nav } from '#lib/data/config.ts';
	import { isFixedPalettePath } from '#lib/theme-shared.ts';
	import MainShell from './(main)/MainShell.svelte';

	let status = $derived(page.status);
	let isNotFound = $derived(status === 404);
	let fixedPalette = $derived(isFixedPalettePath(page.url.pathname));
	let rawMessage = $derived(page.error?.message?.trim());
	let detailMessage = $derived(
		isNotFound &&
			rawMessage &&
			rawMessage !== 'Not Found' &&
			rawMessage !== 'Not found' &&
			rawMessage !== 'Internal Error'
			? rawMessage
			: undefined
	);
	let heading = $derived(
		isNotFound ? 'Page not found' : status >= 500 ? 'Something went wrong' : `Error ${status}`
	);
	let showBlog = hasPublishedBlogPosts();
</script>

<PageMeta
	title={isNotFound ? 'Page not found' : `Error ${status}`}
	description={isNotFound
		? 'The requested page could not be found on ramisbhatty.com.'
		: 'An error occurred while loading this page.'}
	robots="noindex, nofollow"
	includeSocial={false}
/>

<MainShell manageTheme={!fixedPalette}>
	<section class="py-4">
		<p class="font-mono text-sm text-neutral-500 dark:text-neutral-400">
			{isNotFound ? 'ERROR 404 / NOT FOUND' : `ERROR ${status}`}
		</p>
		<h1 class="mt-4">{heading}</h1>
		{#if isNotFound}
			<p>
				There is no page at <code>{page.url.pathname}</code>. It may have moved, been removed, or
				the address may have a typo.
			</p>
			{#if detailMessage}
				<p class="text-sm text-neutral-600 dark:text-neutral-400">{detailMessage}.</p>
			{/if}
		{:else}
			<p>
				An unexpected error prevented this page from loading. You can try again or use the links
				below to navigate back to the site.
			</p>
		{/if}

		<h2>Where to go next</h2>
		<ul>
			<li>
				<a href={resolve(nav.home)}>Home</a> — Introduction, current focus, and selected projects.
			</li>
			<li><a href={resolve(nav.cv)}>CV</a> — Education, experience, and downloadable PDF.</li>
			<li>
				<a href={resolve('education')}>Education</a> — Degree modules, marks, and school record.
			</li>
			{#if showBlog}
				<li><a href={resolve(nav.blog)}>Blog</a> — Notes and longer-form writing.</li>
			{/if}
		</ul>
	</section>
</MainShell>
