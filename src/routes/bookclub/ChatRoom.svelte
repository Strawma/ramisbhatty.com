<script lang="ts">
	import { enhanceForm } from '#lib/forms.ts';
	import type { SubmitFunction } from '$app/forms';
	import { onMount, untrack } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import {
		getSoundEffectsSnapshot,
		initializeSoundEffects,
		playSoundTone,
		subscribeToSoundEffects,
		type SoundEffectsSnapshot
	} from '#lib/components/bookclub/sound-effects.ts';

	const CHAT_POLL_INTERVAL_MS = 5_000;
	const CHAT_POLL_TIMEOUT_MS = 10_000;

	type Message = {
		id: string;
		memberId: string;
		memberName: string;
		memberColor: string;
		memberColorNeedsOutline: boolean;
		body: string;
		createdAt: string;
		isOwn: boolean;
		isAnnouncement: boolean;
		isDeleted: boolean;
		canRestore: boolean;
		deletedBy: 'member' | 'admin' | null;
	};

	type Member = {
		id: string;
		name: string;
		isOwn: boolean;
		isOnline: boolean;
	};

	type ChatState = {
		messages: Message[];
		members: Member[];
	};

	let {
		messages,
		members,
		isAdmin
	}: {
		messages: Message[];
		members: Member[];
		isAdmin: boolean;
	} = $props();
	let polledState = $derived<ChatState | null>({ messages, members });
	let visibleMessages = $derived(polledState?.messages ?? messages);
	let visibleMembers = $derived(polledState?.members ?? members);
	let onlineMemberCount = $derived(visibleMembers.filter((member) => member.isOnline).length);
	let pollError = $state<string | null>(null);
	let chatActionPending = $state(false);
	let soundEffects = $state<SoundEffectsSnapshot>(getSoundEffectsSnapshot());
	let messageList = $state<HTMLDivElement | null>(null);
	let stickToBottom = $state(true);
	let hasSeenMessages = false;
	let hasInitialisedScroll = false;
	const seenMessageIds = new SvelteSet<string>();
	const previousOnlineMemberIds = new SvelteSet<string>();
	let hasSeenPresence = false;
	let pollInFlight: Promise<void> | null = null;
	let pollQueued = false;
	let pollController: AbortController | null = null;
	let pollStopped = false;

	onMount(() => {
		initializeSoundEffects();
		return subscribeToSoundEffects((nextSnapshot) => (soundEffects = nextSnapshot));
	});

	$effect(() => {
		void Promise.resolve(visibleMessages).then(() => {
			if (!messageList || (!stickToBottom && hasInitialisedScroll)) return;

			messageList.scrollTop = messageList.scrollHeight;
			hasInitialisedScroll = true;
		});
	});

	async function fetchChatState(): Promise<void> {
		const controller = new AbortController();
		const timeout = window.setTimeout(() => controller.abort(), CHAT_POLL_TIMEOUT_MS);
		pollController = controller;

		try {
			const response = await fetch('/bookclub/chat', {
				headers: { accept: 'application/json' },
				credentials: 'same-origin',
				cache: 'no-store',
				signal: controller.signal
			});

			if (!response.ok || response.redirected) {
				throw new Error('The chat request was not accepted.');
			}

			const nextState = (await response.json()) as Partial<ChatState>;
			if (!Array.isArray(nextState.messages) || !Array.isArray(nextState.members)) {
				throw new Error('The chat response was invalid.');
			}

			polledState = nextState as ChatState;
			pollError = null;
		} catch (error) {
			if (!pollStopped) {
				pollError =
					error instanceof DOMException && error.name === 'AbortError'
						? 'Chat refresh timed out.'
						: 'Chat refresh is currently unavailable.';
			}
		} finally {
			window.clearTimeout(timeout);
			if (pollController === controller) pollController = null;
		}
	}

	async function refreshMessages(): Promise<void> {
		if (pollStopped) return;

		if (pollInFlight) {
			pollQueued = true;
			await pollInFlight;
			if (pollQueued && !pollStopped) {
				pollQueued = false;
				await refreshMessages();
			}
			return;
		}

		pollInFlight = fetchChatState();
		try {
			await pollInFlight;
		} finally {
			pollInFlight = null;
		}
	}

	onMount(() => {
		pollStopped = false;
		void refreshMessages();

		const pollIfVisible = () => {
			if (document.visibilityState === 'visible') void refreshMessages();
		};
		const handleVisibilityChange = () => {
			if (document.visibilityState === 'visible') void refreshMessages();
		};
		const interval = window.setInterval(pollIfVisible, CHAT_POLL_INTERVAL_MS);
		document.addEventListener('visibilitychange', handleVisibilityChange);

		return () => {
			pollStopped = true;
			pollQueued = false;
			pollController?.abort();
			window.clearInterval(interval);
			document.removeEventListener('visibilitychange', handleVisibilityChange);
		};
	});

	const enhanceChatForm: SubmitFunction = ({ cancel }) => {
		if (chatActionPending) {
			cancel();
			return;
		}

		chatActionPending = true;
		return async ({ update, result }) => {
			try {
				await update({ refreshAll: false });
				if (result.type === 'success' || result.type === 'failure') {
					await refreshMessages();
				}
			} finally {
				chatActionPending = false;
			}
		};
	};

	$effect(() => {
		const currentMembers = visibleMembers;
		const currentOnlineMemberIds = new Set(
			currentMembers.filter((member) => member.isOnline).map((member) => member.id)
		);

		if (!hasSeenPresence) {
			hasSeenPresence = true;
		} else if (soundEffects.enabled) {
			for (const member of currentMembers) {
				if (
					member.isOnline &&
					!member.isOwn &&
					!untrack(() => previousOnlineMemberIds.has(member.id))
				) {
					playMemberOnlineSound();
				}
			}
		}

		untrack(() => {
			previousOnlineMemberIds.clear();
			for (const memberId of currentOnlineMemberIds) previousOnlineMemberIds.add(memberId);
		});
	});

	$effect(() => {
		const currentMessages = visibleMessages;
		const newMessages = currentMessages.filter(
			(message) => !untrack(() => seenMessageIds.has(message.id))
		);

		untrack(() => {
			for (const message of currentMessages) seenMessageIds.add(message.id);
		});

		if (!hasSeenMessages) {
			hasSeenMessages = true;
			return;
		}

		if (soundEffects.enabled) {
			for (const message of newMessages) {
				if (!message.isOwn) playMessageSound(message);
			}
		}
	});

	function playMessageSound(message: Message): void {
		if (message.isAnnouncement) {
			if (message.body.startsWith('MEMBER REMOVED:')) {
				playSoundTone(240, 0.12, 0, 'sawtooth');
				playSoundTone(150, 0.2, 0.12, 'sawtooth');
				return;
			}

			playSoundTone(520, 0.1, 0, 'triangle');
			playSoundTone(780, 0.16, 0.1, 'triangle');
			return;
		}

		playSoundTone(660, 0.12, 0, 'sine');
	}

	function playMemberOnlineSound(): void {
		playSoundTone(740, 0.08, 0, 'sine');
		playSoundTone(1040, 0.14, 0.08, 'sine');
	}

	function updateScrollPosition(): void {
		if (!messageList) return;
		stickToBottom =
			messageList.scrollHeight - messageList.scrollTop - messageList.clientHeight < 32;
	}

	function formatMessageTime(value: string): string {
		return new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
	}

	function formatMessageDate(value: string): string {
		return new Date(value).toLocaleDateString([], {
			weekday: 'short',
			month: 'short',
			day: 'numeric'
		});
	}

	function messageDateKey(value: string): string {
		return new Date(value).toLocaleDateString();
	}
</script>

<section
	id="chatroom"
	aria-label="Book club chatroom"
	class="border-4 border-black bg-[#d4d0c8] shadow-[4px_4px_0_#000]"
>
	<div class="flex min-h-56 flex-col p-3">
		<p class="mb-3 text-[10px] text-gray-600">
			Incoming messages and new arrivals use browser-generated tones. Toggle them with SOUND FX in
			the club menu.
		</p>
		{#if pollError}
			<p
				class="mb-3 border-2 border-black bg-[#fff0f0] px-2 py-1 text-[10px] text-[#800000]"
				role="status"
			>
				{pollError} New messages will be retried automatically.
			</p>
		{/if}
		<div
			aria-live="polite"
			bind:this={messageList}
			onscroll={updateScrollPosition}
			data-inner-scroll
			class="flex max-h-72 min-h-40 flex-1 flex-col gap-1 overflow-y-auto border-2 border-black bg-black p-3 font-mono text-xs text-green-400"
		>
			{#if visibleMessages.length === 0}
				<p>&gt; no messages yet. Say something about a book.</p>
			{:else}
				{#each visibleMessages as message, index (message.id)}
					{const previousMessage = $derived(visibleMessages[index - 1])}
					{#if !previousMessage || messageDateKey(previousMessage.createdAt) !== messageDateKey(message.createdAt)}
						<div
							role="separator"
							class="my-2 border-y border-green-800 py-1 text-center text-[10px] font-bold text-green-500 sm:text-xs"
						>
							{formatMessageDate(message.createdAt)}
						</div>
					{/if}
					<div
						class={[
							'grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-2 gap-y-0.5 sm:grid-cols-[4.5rem_minmax(6rem,8rem)_minmax(0,1fr)_auto] sm:gap-2',
							message.isAnnouncement && 'my-1'
						]}
					>
						<time class="shrink-0 text-green-700" datetime={message.createdAt}>
							[{formatMessageTime(message.createdAt)}]
						</time>
						{#if message.isAnnouncement}
							<span class="col-span-2 min-w-0 font-bold break-words text-yellow-300 sm:col-span-2">
								SYSTEM: {message.body}
							</span>
						{:else}
							<span
								style={`color: ${message.memberColor}; --member-color: ${message.memberColor};`}
								class={[
									'min-w-0 truncate font-bold',
									message.memberColorNeedsOutline && 'chat-name-outline'
								]}
								title={message.memberName}
							>
								{message.memberName}:
							</span>
							<span
								class={[
									'col-span-3 row-start-2 min-w-0 break-words sm:col-span-1 sm:row-auto',
									message.isDeleted && 'text-gray-500 italic'
								]}
							>
								{message.body}
							</span>
						{/if}
						{#if !message.isAnnouncement && !message.isDeleted && (isAdmin || message.isOwn)}
							<form
								method="POST"
								action={message.isOwn ? '?/deleteOwnMessage' : '?/deleteMessage'}
								{@attach enhanceForm(enhanceChatForm)}
								class="col-start-3 row-start-1 ml-auto shrink-0 sm:col-auto sm:row-auto"
							>
								<input type="hidden" name="messageId" value={message.id} />
								<button
									type="submit"
									disabled={chatActionPending}
									aria-label={message.isOwn ? 'Delete your message' : 'Tombstone message as admin'}
									class="text-red-400 underline hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
								>
									[x]
								</button>
							</form>
						{/if}
						{#if message.isDeleted && message.canRestore && ((message.isOwn && message.deletedBy === 'member') || (isAdmin && message.deletedBy === 'admin'))}
							<form
								method="POST"
								action="?/restoreMessage"
								{@attach enhanceForm(enhanceChatForm)}
								class="col-start-3 row-start-1 ml-auto shrink-0 sm:col-auto sm:row-auto"
							>
								<input type="hidden" name="messageId" value={message.id} />
								<button
									type="submit"
									disabled={chatActionPending}
									aria-label="Restore deleted message"
									class="text-lime-300 underline hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
								>
									[RESTORE]
								</button>
							</form>
						{/if}
					</div>
				{/each}
			{/if}
		</div>
		<div class="mt-3 border-2 border-black bg-[#c0c0c0] p-2 text-[10px] text-black">
			<div class="mb-2 flex items-center justify-between gap-2 font-bold text-[#000080]">
				<h3>CLUB MEMBERS</h3>
				<span>{onlineMemberCount}/{visibleMembers.length} ONLINE</span>
			</div>
			<ul
				data-inner-scroll
				class="grid max-h-28 gap-1 overflow-y-auto border-2 border-black bg-white p-2 sm:grid-cols-2"
			>
				{#each visibleMembers as member (member.id)}
					<li class="flex min-w-0 items-center gap-2">
						<span
							class={[
								'h-2 w-2 shrink-0 rounded-full border border-black',
								member.isOnline ? 'bg-green-600' : 'bg-red-700'
							]}
							aria-hidden="true"
						></span>
						<span class="min-w-0 truncate font-bold" title={member.name}>
							{member.name}{member.isOwn ? ' (YOU)' : ''}
						</span>
						<span class="ml-auto shrink-0 text-gray-600">
							{member.isOnline ? 'ONLINE' : 'OFFLINE'}
						</span>
					</li>
				{/each}
			</ul>
		</div>
		<form
			method="POST"
			action="?/sendMessage"
			{@attach enhanceForm(enhanceChatForm)}
			aria-busy={chatActionPending}
			class="mt-3 flex gap-2"
		>
			<label for="chat-message" class="sr-only">Chat message</label>
			<input
				id="chat-message"
				name="body"
				maxlength="500"
				required
				placeholder="type a message..."
				class="min-w-0 flex-1 border-2 border-black bg-white px-2 py-2 text-xs focus:ring-2 focus:ring-[#000080] focus:outline-none"
			/>
			<button
				type="submit"
				disabled={chatActionPending}
				class="border-2 border-black bg-[#d4d0c8] px-3 py-2 font-bold shadow-[2px_2px_0_#000] hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
			>
				{chatActionPending ? 'WAIT...' : 'SEND'}
			</button>
		</form>
		<p class="mt-2 text-right text-[10px] text-gray-600">
			Refreshes every 5 seconds while visible.
		</p>
	</div>
</section>

<style>
	.chat-name-outline {
		color: white !important;
		background-color: var(--member-color);
		border: 1px solid white;
		padding: 0 2px;
		text-shadow: 1px 1px 0 rgb(0 0 0 / 0.75);
	}
</style>
