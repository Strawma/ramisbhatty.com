<!-- src/routes/(main)/Footer.svelte -->
<script lang="ts">
	import { contact, nav } from '#lib/data/config.ts';
	import { resolve } from '$app/paths';
</script>

<footer
	class="mx-auto w-full max-w-3xl px-6 py-8 text-sm text-neutral-500 dark:text-neutral-400 print:hidden"
>
	<div
		class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-neutral-200 pt-6 dark:border-neutral-800"
	>
		<p>© {new Date().getFullYear()} {contact.name}</p>
		<div class="flex flex-wrap gap-x-4 gap-y-2">
			<a
				href="mailto:{contact.email}"
				class="underline underline-offset-4 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4"
			>
				Email
			</a>
			<a
				href={contact.github}
				rel="external"
				class="underline underline-offset-4 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4"
			>
				GitHub
			</a>
			<a
				href={contact.linkedin}
				rel="external"
				class="underline underline-offset-4 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4"
			>
				LinkedIn
			</a>
			<a
				href={resolve(nav.silly)}
				class="transition-colors hover:text-neutral-700 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 dark:hover:text-neutral-200"
				aria-label="Visit the silly version of this site"
			>
				:)
			</a>
		</div>
	</div>
</footer>
