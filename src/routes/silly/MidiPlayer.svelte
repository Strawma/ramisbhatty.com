<script lang="ts">
	import { getHorrorPitchBend, getNextHauntedMidiDelayMs } from './silly-horror-data';

	// MIDI is loaded lazily because the audio library and files are only useful after user input.
	let {
		midiFiles,
		class: tailwind = '',
		horror = false
	}: {
		midiFiles: Record<string, unknown>;
		class?: string;
		horror?: boolean;
	} = $props();

	interface MidiEvent {
		t: number;
		m: number[];
	}

	interface TinySynth {
		getAudioContext: () => AudioContext;
		loadMIDI: (data: Uint8Array) => void;
		playMIDI: () => void;
		stopMIDI: () => void;
		locateMIDI: (tick: number) => void;
		setMasterVol: (vol: number) => void;
		getPlayStatus: () => { play: boolean; curTick: number; maxTick: number };
		ready: () => Promise<void>;
		song?: { tempo: number; timebase: number; ev: MidiEvent[] };
		tick2Time?: number;
		send?: (msg: number[], time?: number) => void;
	}

	const MAX_VOLUME = 0.6;
	const VOLUME_STEPS = 10;
	const volumePips = Array.from({ length: VOLUME_STEPS }, (_, index) => index + 1);

	let synth = $state<TinySynth | null>(null);
	let currentMidiUrl = $state<string | null>(null);
	let isPlaying = $state<boolean>(false);
	let isLoading = $state<boolean>(false);
	let volumeLevel = $state<number>(4);
	let volume = $derived((volumeLevel / VOLUME_STEPS) * MAX_VOLUME);

	let playbackInterval: number | undefined;
	let wobbleInterval: number | undefined;
	let baseTempo = 120;
	let baseTempoEvents: { event: MidiEvent; tempo: number }[] = [];
	let wobbleStep = 0;
	let hauntedStep = 0;
	let loadToken = 0;
	let destroyed = false;

	const midiList = $derived(
		Object.entries(midiFiles).map(([path, url]) => ({
			name: path.split('/').pop()?.replace('.mid', '') || 'Unknown',
			url: url as string
		}))
	);

	function sendPitchBendAllChannels(s: TinySynth, value: number) {
		if (!s.send) return;
		const clamped = Math.max(0, Math.min(16383, Math.round(value)));
		const lsb = clamped & 0x7f;
		const msb = (clamped >> 7) & 0x7f;
		for (let ch = 0; ch < 16; ch += 1) {
			s.send([0xe0 | ch, lsb, msb]);
		}
	}

	function stopWobble(s: TinySynth | null) {
		if (wobbleInterval) {
			clearInterval(wobbleInterval);
			wobbleInterval = undefined;
		}
		if (s) sendPitchBendAllChannels(s, 8192);
	}

	function snapshotTrackTempo(s: TinySynth) {
		baseTempo = s.song?.tempo ?? 120;
		baseTempoEvents = [];
		for (const event of s.song?.ev ?? []) {
			if (event.m[0] === 0xff51 && typeof event.m[1] === 'number') {
				baseTempoEvents.push({ event, tempo: event.m[1] });
			}
		}
	}

	function applyHorrorModulation(s: TinySynth, enabled: boolean) {
		const scale = enabled ? 0.68 : 1;
		if (s.song && s.song.timebase > 0) {
			for (const { event, tempo } of baseTempoEvents) {
				event.m[1] = tempo * scale;
			}
			s.song.tempo = baseTempo * scale;
			s.tick2Time = (4 * 60) / s.song.tempo / s.song.timebase;
		}

		stopWobble(s);
		if (enabled) {
			wobbleStep = 0;
			sendPitchBendAllChannels(s, getHorrorPitchBend(wobbleStep));
			wobbleInterval = window.setInterval(() => {
				wobbleStep += 1;
				sendPitchBendAllChannels(s, getHorrorPitchBend(wobbleStep));
			}, 280);
		}
	}

	async function initSynth() {
		if (synth) return synth;

		// @ts-expect-error - library import
		const module = await import('webaudio-tinysynth');
		const WebAudioTinySynth = module.default || module;

		synth = new WebAudioTinySynth({
			quality: 0,
			useReverb: 1,
			voices: 64
		});
		if (synth) synth.setMasterVol(volume);

		return synth;
	}

	function getRandomMidi() {
		if (midiList.length === 0) return null;
		const randomIndex = Math.floor(Math.random() * midiList.length);
		return midiList[randomIndex];
	}

	async function playRandomSong(options: { haunted?: boolean } = {}) {
		const initialMidi = getRandomMidi();
		if (!initialMidi) return;

		let midi = initialMidi;
		while (midi.url === currentMidiUrl && midiList.length > 1) {
			const nextMidi = getRandomMidi();
			if (!nextMidi) return;
			midi = nextMidi;
		}
		await loadAndPlay(midi.url, options);
	}

	async function loadAndPlay(url: string, options: { haunted?: boolean } = {}) {
		const haunted = options.haunted ?? false;
		const token = ++loadToken;
		isLoading = true;
		stopMonitoring();

		try {
			const s = await initSynth();
			if (!s || destroyed || token !== loadToken || (haunted && !horror)) return;

			const response = await fetch(url);
			const arrayBuffer = await response.arrayBuffer();
			if (destroyed || token !== loadToken || (haunted && !horror)) return;

			const ac = s.getAudioContext();
			if (ac.state === 'suspended') {
				await ac.resume().catch(() => {});
			}
			if (destroyed || token !== loadToken || (haunted && !horror)) return;
			if (haunted && ac.state !== 'running') return;

			s.stopMIDI();
			// Loading a new MIDI can reset synth state, so reapply the current volume.
			s.setMasterVol(volume);

			s.loadMIDI(new Uint8Array(arrayBuffer));
			snapshotTrackTempo(s);
			applyHorrorModulation(s, horror);
			s.playMIDI();

			currentMidiUrl = url;
			isPlaying = true;
			startMonitoring(s);
		} catch (error) {
			console.error('MIDI Load Error:', error);
		} finally {
			if (token === loadToken) {
				isLoading = false;
			}
		}
	}

	async function resumeOrStartHaunted() {
		if (destroyed || isLoading || isPlaying || !horror) return;
		if (!synth || !currentMidiUrl) {
			await playRandomSong({ haunted: true });
			return;
		}

		const token = ++loadToken;
		const s = synth;
		const ac = s.getAudioContext();
		if (ac.state === 'suspended') {
			await ac.resume().catch(() => {});
		}
		if (destroyed || token !== loadToken || !horror || isPlaying || ac.state !== 'running') {
			return;
		}

		applyHorrorModulation(s, true);
		s.playMIDI();
		isPlaying = true;
		startMonitoring(s);
	}

	function startMonitoring(s: TinySynth) {
		// TinySynth does not expose a completion event, so poll its tick position and choose the next
		// track when the current one reaches its end.
		playbackInterval = window.setInterval(() => {
			const status = s.getPlayStatus();
			if (isPlaying !== status.play) isPlaying = status.play;
			if (status.play && status.maxTick > 0 && status.curTick >= status.maxTick) {
				playRandomSong();
			}
		}, 200);
	}

	function stopMonitoring() {
		if (playbackInterval) {
			clearInterval(playbackInterval);
			playbackInterval = undefined;
		}
	}

	async function togglePlay() {
		if (!synth) {
			await playRandomSong();
			return;
		}
		const ac = synth.getAudioContext();
		if (ac.state === 'suspended') await ac.resume();

		if (isPlaying) {
			loadToken += 1;
			stopMonitoring();
			synth.stopMIDI();
			isPlaying = false;
		} else {
			applyHorrorModulation(synth, horror);
			synth.playMIDI();
			isPlaying = true;
			startMonitoring(synth);
		}
	}

	function skipSong() {
		playRandomSong();
	}

	function updateVolume(e: Event) {
		const target = e.target as HTMLInputElement;
		const parsed = Math.round(Number(target.value));
		volumeLevel = Number.isFinite(parsed) ? Math.max(0, Math.min(VOLUME_STEPS, parsed)) : 0;
		if (synth) {
			synth.setMasterVol((volumeLevel / VOLUME_STEPS) * MAX_VOLUME);
		}
	}

	$effect(() => {
		if (synth && currentMidiUrl) {
			applyHorrorModulation(synth, horror);
		}
	});

	$effect(() => {
		if (!horror || typeof window === 'undefined') return;

		const currentlyPlaying = isPlaying;
		let cancelled = false;
		let timer: number | undefined;

		const scheduleNext = () => {
			const delayMs = getNextHauntedMidiDelayMs(hauntedStep++, currentlyPlaying);
			timer = window.setTimeout(() => {
				if (cancelled || destroyed || !horror) return;
				if (currentlyPlaying) {
					void playRandomSong({ haunted: true }).finally(() => {
						if (!cancelled && !destroyed && horror && isPlaying) {
							scheduleNext();
						}
					});
				} else {
					void resumeOrStartHaunted().finally(() => {
						if (!cancelled && !destroyed && horror && !isPlaying) {
							scheduleNext();
						}
					});
				}
			}, delayMs);
		};

		scheduleNext();

		return () => {
			cancelled = true;
			if (timer !== undefined) clearTimeout(timer);
		};
	});

	$effect(() => {
		return () => {
			// Audio and polling must stop when the route is destroyed or the player is replaced.
			destroyed = true;
			loadToken += 1;
			stopMonitoring();
			stopWobble(synth);
			if (synth) synth.stopMIDI();
		};
	});
</script>

<div
	class="p-4 text-center select-none {horror
		? 'silly-horror-panel'
		: 'border-4 border-black bg-gradient-to-b from-[#ff00ff] to-[#8b008b]'} {tailwind}"
	style={horror ? undefined : 'box-shadow: 4px 4px 0 #000;'}
	aria-busy={isLoading}
>
	<p class="mb-2 text-sm font-bold drop-shadow-md {horror ? 'text-red-400' : 'text-yellow-300'}">
		{horror ? '▓ TAPE DECK ▓' : '♫ MIDI MUSIC ♫'}
	</p>
	<p class="sr-only" role="status" aria-live="polite">
		{isLoading ? 'Loading MIDI music' : isPlaying ? 'MIDI music playing' : 'MIDI music paused'}
	</p>

	<!-- Controls -->
	<div class="mb-3 flex justify-center gap-2">
		<button
			onclick={togglePlay}
			disabled={isLoading}
			aria-pressed={isPlaying}
			class="min-w-[80px] px-3 py-1 text-sm font-bold focus-visible:outline-4 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 {horror
				? 'silly-horror-btn focus-visible:outline-red-400'
				: 'cursor-pointer border-2 border-black bg-gradient-to-b from-[#c0c0c0] to-[#808080] hover:from-[#e0e0e0] focus-visible:outline-yellow-300 active:translate-y-[1px] active:border-t-black active:border-l-black'}"
			style={horror ? undefined : 'box-shadow: 2px 2px 0 #000;'}
		>
			{#if isLoading}
				...
			{:else}
				{isPlaying ? '⏸ PAUSE' : '▶ PLAY'}
			{/if}
		</button>

		<button
			onclick={skipSong}
			disabled={!currentMidiUrl}
			aria-label="Skip to another MIDI song"
			class="px-3 py-1 text-sm font-bold focus-visible:outline-4 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 {horror
				? 'silly-horror-btn focus-visible:outline-red-400'
				: 'cursor-pointer border-2 border-black bg-gradient-to-b from-[#c0c0c0] to-[#808080] hover:from-[#e0e0e0] focus-visible:outline-yellow-300 active:translate-y-[1px] active:border-t-black active:border-l-black'}"
			style={horror ? undefined : 'box-shadow: 2px 2px 0 #000;'}
		>
			⏭ SKIP
		</button>
	</div>

	<!-- Pipped volume bar -->
	<div class="mx-auto max-w-[144px]">
		<div
			class="flex items-center justify-between text-xs font-bold {horror
				? 'text-red-400'
				: 'text-white'}"
		>
			<label for="midi-volume">VOL:</label>
			<span class="font-mono">{volumeLevel === 0 ? 'MUTE' : `${volumeLevel * 10}%`}</span>
		</div>
		<div
			class="relative mt-1 flex h-6 w-full items-stretch gap-[2px] border-2 bg-black p-1 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 {horror
				? 'border-red-900 has-[:focus-visible]:outline-red-400'
				: 'border-black has-[:focus-visible]:outline-yellow-300'}"
		>
			{#each volumePips as pip (pip)}
				{const lit = $derived(pip <= volumeLevel)}
				<span
					aria-hidden="true"
					data-volume-pip={lit ? 'on' : 'off'}
					class="flex-1 {horror
						? lit
							? pip >= 9
								? 'bg-red-400'
								: 'bg-red-600'
							: 'bg-[#1c0b0e]'
						: lit
							? pip >= 9
								? 'bg-[#ff2222]'
								: pip >= 7
									? 'bg-[#ffff00]'
									: 'bg-[#00ff00]'
							: 'bg-neutral-800'}"
				></span>
			{/each}
			<input
				id="midi-volume"
				type="range"
				min="0"
				max={VOLUME_STEPS}
				step="1"
				value={volumeLevel}
				oninput={updateVolume}
				class="absolute inset-0 m-0 h-full w-full cursor-pointer opacity-0"
				aria-valuetext={volumeLevel === 0 ? 'Muted' : `${volumeLevel * 10} percent`}
			/>
		</div>
	</div>
</div>
