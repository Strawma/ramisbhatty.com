<!-- src/routes/(main)/+layout.svelte -->
<script lang="ts">
	import MainShell from './MainShell.svelte';

	let { children } = $props();
</script>

<MainShell>
	{@render children()}
</MainShell>
