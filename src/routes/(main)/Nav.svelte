<!-- src/routes/(main)/Nav.svelte -->
<script lang="ts">
	import ThemeToggle from '#lib/components/main/ThemeToggle.svelte';
	import { hasPublishedBlogPosts } from '#lib/content.ts';
	import { contact, nav } from '#lib/data/config.ts';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';

	let { showThemeToggle = true }: { showThemeToggle?: boolean } = $props();

	const links = [
		{ label: 'CV', href: nav.cv },
		...(hasPublishedBlogPosts() ? [{ label: 'Blog', href: nav.blog }] : [])
	];

	// Navigation data stays slashless because SvelteKit's resolve() accepts route paths in that form.
	// URL.pathname is absolute, so normalize before comparing it for active-link styling.
	function isActive(path: string): boolean {
		const pathname = path ? `/${path}` : '/';
		return (
			page.url.pathname === pathname ||
			(pathname !== '/' && page.url.pathname.startsWith(`${pathname}/`))
		);
	}
</script>

<nav
	class="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-4 px-6 py-6 print:hidden"
	aria-label="Main navigation"
>
	<a
		href={resolve(nav.home)}
		class="text-lg font-bold transition-colors hover:text-neutral-600 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 dark:hover:text-neutral-300"
	>
		{contact.name}
	</a>
	<div class="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
		<a
			href={resolve(nav.home)}
			aria-current={isActive(nav.home) ? 'page' : undefined}
			class="decoration-neutral-400 underline-offset-4 transition-colors hover:text-neutral-600 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 dark:decoration-neutral-500 dark:hover:text-neutral-300"
			class:font-semibold={isActive(nav.home)}
			class:underline={isActive(nav.home)}
		>
			Home
		</a>
		{#each links as link (link.href)}
			<a
				href={resolve(link.href)}
				aria-current={isActive(link.href) ? 'page' : undefined}
				class="decoration-neutral-400 underline-offset-4 transition-colors hover:text-neutral-600 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 dark:decoration-neutral-500 dark:hover:text-neutral-300"
				class:font-semibold={isActive(link.href)}
				class:underline={isActive(link.href)}
			>
				{link.label}
			</a>
		{/each}
		{#if showThemeToggle}
			<span aria-hidden="true" class="hidden h-4 w-px bg-neutral-300 sm:block dark:bg-neutral-700"
			></span>
			<ThemeToggle />
		{/if}
	</div>
</nav>
