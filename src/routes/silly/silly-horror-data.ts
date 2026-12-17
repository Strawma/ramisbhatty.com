export const SILLY_HORROR_STORAGE_KEY = 'silly-horror-mode';

export function parseSillyHorrorPreference(value: string | null | undefined): boolean {
	return value === '1';
}

export const HORROR_ARCHIVE_RECORDS: readonly string[] = [
	'SIGNAL LOG 04-A: A 56k dial-up handshake has been repeating from the Bournemouth seafront since 03:14 UTC. No carrier has claimed the line.',
	'VISITOR LEDGER: The hit counter stopped advancing in October 1998. Every refresh since then has only changed the number of reflections behind you.',
	'BROWSER ADVISORY: Netscape Navigator 4.0 users report an extra scroll bar appearing below the fold after midnight. Do not drag it.',
	'MONITOR NOTICE: If you see a second face in the dark glass beside your reflection, reduce brightness and step away from the desk.',
	'TAPE DECK REPORT: The MIDI player resumed playback on three disconnected machines at 03:11. All tracks played two semitones flat.',
	'ARCHIVE FRAGMENT 19: The blue animated sprite in the banner is no longer stored inside the image file. Clearing your cache will not remove it.',
	'CHANNEL 04 NOTICE: Emergency broadcast tests are scheduled for every Tuesday at 03:14. Today is not Tuesday.',
	'SYSTEM LOG: An outbound message was queued to advertising@ramisbhatty.com from your terminal before this page finished loading.'
];

export function getHorrorClickMessage(clicks: number): string {
	if (clicks <= 0) return '';
	if (clicks === 1) return 'It heard that.';
	if (clicks === 2) return 'Please stop pressing it.';
	if (clicks === 3) return 'The hallway lock just clicked.';
	if (clicks === 4) return 'That was not your cursor.';
	return `Signal locked. ${clicks} transmissions logged.`;
}

const HORROR_EPOCH_MS = Date.UTC(1998, 9, 31, 3, 14, 59);

function padTwo(value: number): string {
	return String(value).padStart(2, '0');
}

export function formatHorrorTimestamp(elapsedSeconds: number): string {
	const safeSeconds = Math.max(0, Math.floor(elapsedSeconds));
	const date = new Date(HORROR_EPOCH_MS - safeSeconds * 1000);
	const year = date.getUTCFullYear();
	const month = padTwo(date.getUTCMonth() + 1);
	const day = padTwo(date.getUTCDate());
	const hours = padTwo(date.getUTCHours());
	const minutes = padTwo(date.getUTCMinutes());
	const seconds = padTwo(date.getUTCSeconds());
	return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

// Freeze on occasional beats and jump forward to simulate an unstable VHS timecode counter.
const CLOCK_DELTA_PATTERN = [1, 1, 0, 2, 1, 0, 0, 3, 1, 1, 0, 2] as const;

export function nextHorrorClockDelta(stepIndex: number): number {
	const safeIndex = Math.abs(Math.floor(stepIndex)) % CLOCK_DELTA_PATTERN.length;
	return CLOCK_DELTA_PATTERN[safeIndex];
}

// Abruptly sag and snap back on capstan drag beats rather than drifting smoothly.
const PITCH_BEND_PATTERN = [
	5560, 5520, 5580, 5490, 4620, 4420, 5540, 5510, 5590, 5500, 4520, 5570, 5460, 4380, 4460, 5550
] as const;

export function getHorrorPitchBend(stepIndex: number): number {
	const safeIndex = Math.abs(Math.floor(stepIndex)) % PITCH_BEND_PATTERN.length;
	return PITCH_BEND_PATTERN[safeIndex];
}

export type HorrorGlitchKind = 'tear' | 'sync' | 'dropout';

export interface HorrorGlitchBurst {
	kind: HorrorGlitchKind;
	delayMs: number;
	durationMs: number;
}

const GLITCH_BURST_PATTERN: readonly HorrorGlitchBurst[] = [
	{ kind: 'tear', delayMs: 2300, durationMs: 120 },
	{ kind: 'sync', delayMs: 4900, durationMs: 140 },
	{ kind: 'dropout', delayMs: 2100, durationMs: 170 },
	{ kind: 'tear', delayMs: 5800, durationMs: 95 },
	{ kind: 'dropout', delayMs: 3200, durationMs: 190 },
	{ kind: 'sync', delayMs: 2700, durationMs: 110 }
] as const;

export function getNextHorrorGlitchBurst(stepIndex: number): HorrorGlitchBurst {
	const safeIndex = Math.abs(Math.floor(stepIndex)) % GLITCH_BURST_PATTERN.length;
	return GLITCH_BURST_PATTERN[safeIndex];
}

// Fictional broadcast alert frequencies kept distinct from FCC EAS (853/960 Hz) and SAME FSK tones.
export const HORROR_ALERT_CONFIG = {
	burstCarrierHz: [440, 610, 370, 520, 395, 575] as const,
	toneFrequenciesHz: [698, 748, 1047] as const,
	toneSagHz: 18
} as const;

const HAUNTED_UNPAUSE_DELAYS_MS = [14_000, 19_000, 11_000, 24_000, 16_000] as const;
const HAUNTED_SKIP_DELAYS_MS = [22_000, 31_000, 18_000, 27_000, 34_000] as const;

export function getNextHauntedMidiDelayMs(stepIndex: number, isPlaying: boolean): number {
	const table = isPlaying ? HAUNTED_SKIP_DELAYS_MS : HAUNTED_UNPAUSE_DELAYS_MS;
	const safeIndex = Math.abs(Math.floor(stepIndex)) % table.length;
	return table[safeIndex];
}
