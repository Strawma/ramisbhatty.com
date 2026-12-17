import { describe, expect, it } from 'vitest';
import {
	formatHorrorTimestamp,
	getHorrorClickMessage,
	getHorrorPitchBend,
	getNextHauntedMidiDelayMs,
	getNextHorrorGlitchBurst,
	HORROR_ALERT_CONFIG,
	HORROR_ARCHIVE_RECORDS,
	nextHorrorClockDelta,
	parseSillyHorrorPreference
} from '../src/routes/silly/silly-horror-data';

describe('silly analogue-horror mode helpers', () => {
	it('parses only explicit horror opt-in values', () => {
		expect(parseSillyHorrorPreference('1')).toBe(true);
		expect(parseSillyHorrorPreference('0')).toBe(false);
		expect(parseSillyHorrorPreference('dark')).toBe(false);
		expect(parseSillyHorrorPreference(null)).toBe(false);
		expect(parseSillyHorrorPreference(undefined)).toBe(false);
	});

	it('escalates click warnings across consecutive presses', () => {
		expect(getHorrorClickMessage(0)).toBe('');
		expect(getHorrorClickMessage(1)).toBe('It heard that.');
		expect(getHorrorClickMessage(2)).toBe('Please stop pressing it.');
		expect(getHorrorClickMessage(3)).toBe('The hallway lock just clicked.');
		expect(getHorrorClickMessage(4)).toBe('That was not your cursor.');
		expect(getHorrorClickMessage(5)).toBe('Signal locked. 5 transmissions logged.');
		expect(getHorrorClickMessage(12)).toBe('Signal locked. 12 transmissions logged.');
	});

	it('counts backwards cleanly from the 1998 broadcast timestamp', () => {
		expect(formatHorrorTimestamp(0)).toBe('1998-10-31 03:14:59');
		expect(formatHorrorTimestamp(59)).toBe('1998-10-31 03:14:00');
		expect(formatHorrorTimestamp(60)).toBe('1998-10-31 03:13:59');
		expect(formatHorrorTimestamp(-5)).toBe('1998-10-31 03:14:59');
	});

	it('provides non-empty emergency archive records', () => {
		expect(HORROR_ARCHIVE_RECORDS.length).toBeGreaterThanOrEqual(5);
		expect(HORROR_ARCHIVE_RECORDS.every((record) => record.trim().length > 0)).toBe(true);
	});

	it('steps the countdown clock with occasional freezes and catch-up jumps', () => {
		const deltas = Array.from({ length: 12 }, (_, step) => nextHorrorClockDelta(step));
		expect(deltas).toContain(0);
		expect(deltas.some((delta) => delta > 1)).toBe(true);
		expect(deltas.reduce((sum, delta) => sum + delta, 0)).toBeGreaterThan(0);
		expect(nextHorrorClockDelta(-3)).toBe(nextHorrorClockDelta(3));
	});

	it('produces 14-bit stepped pitch-bend values with abrupt tape-drag dips', () => {
		const bends = Array.from({ length: 16 }, (_, step) => getHorrorPitchBend(step));
		expect(bends.every((value) => value >= 0 && value <= 16383)).toBe(true);
		expect(bends.some((value) => value < 5000)).toBe(true);
		expect(new Set(bends).size).toBeGreaterThan(2);
	});

	it('schedules irregular glitch bursts across tear, sync, and dropout modes', () => {
		const bursts = Array.from({ length: 6 }, (_, step) => getNextHorrorGlitchBurst(step));
		expect(new Set(bursts.map((burst) => burst.kind))).toEqual(
			new Set(['tear', 'sync', 'dropout'])
		);
		expect(new Set(bursts.map((burst) => burst.delayMs)).size).toBeGreaterThan(3);
		expect(
			bursts.every(
				(burst) => burst.delayMs >= 2000 && burst.durationMs >= 80 && burst.durationMs <= 220
			)
		).toBe(true);
		expect(getNextHorrorGlitchBurst(-2)).toEqual(getNextHorrorGlitchBurst(2));
	});

	it('uses fictional broadcast alert frequencies distinct from FCC EAS/SAME tones', () => {
		const restricted = new Set([853, 960, 1562.5, 2083.3]);
		const allFrequencies = [
			...HORROR_ALERT_CONFIG.burstCarrierHz,
			...HORROR_ALERT_CONFIG.toneFrequenciesHz
		];
		expect(allFrequencies.every((freq) => freq > 200 && freq < 4000)).toBe(true);
		expect(allFrequencies.some((freq) => restricted.has(freq))).toBe(false);
		expect(HORROR_ALERT_CONFIG.toneSagHz).toBeGreaterThan(0);
	});

	it('schedules irregular haunted MIDI unpause and skip delays', () => {
		const unpauseDelays = Array.from({ length: 5 }, (_, step) =>
			getNextHauntedMidiDelayMs(step, false)
		);
		const skipDelays = Array.from({ length: 5 }, (_, step) =>
			getNextHauntedMidiDelayMs(step, true)
		);

		expect(unpauseDelays.every((ms) => ms >= 10_000 && ms <= 25_000)).toBe(true);
		expect(skipDelays.every((ms) => ms >= 15_000 && ms <= 35_000)).toBe(true);
		expect(new Set(unpauseDelays).size).toBeGreaterThan(2);
		expect(new Set(skipDelays).size).toBeGreaterThan(2);
		expect(getNextHauntedMidiDelayMs(-2, false)).toBe(getNextHauntedMidiDelayMs(2, false));
	});
});
