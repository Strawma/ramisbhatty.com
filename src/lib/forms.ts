import { enhance } from '$app/forms';
import type { SubmitFunction } from '$app/forms';
import type { Attachment } from 'svelte/attachments';

// Wrap SvelteKit's enhance action as an attachment until SvelteKit exports an attachment directly.
export function enhanceForm<
	Success extends Record<string, unknown> | undefined = Record<string, unknown>,
	Failure extends Record<string, unknown> | undefined = Record<string, unknown>
>(submit?: SubmitFunction<Success, Failure>): Attachment<HTMLFormElement> {
	return (form) => {
		const { destroy } = enhance(form, submit);
		return () => destroy();
	};
}
