import { HORROR_ALERT_CONFIG } from './silly-horror-data';

export interface CrtAudioController {
	start: (options?: { playAlert?: boolean }) => Promise<boolean>;
	triggerAlert: () => Promise<boolean>;
	stop: () => void;
}

const HISS_GAIN_STEPS = [0.015, 0.017, 0.013, 0.016, 0.004, 0.018, 0.014, 0.016] as const;

function createSoftClipCurve(): Float32Array<ArrayBuffer> {
	const sampleCount = 256;
	const curve = new Float32Array(new ArrayBuffer(sampleCount * 4));
	const drive = 3.2;
	for (let i = 0; i < sampleCount; i += 1) {
		const x = (i * 2) / sampleCount - 1;
		curve[i] = Math.tanh(x * drive);
	}
	return curve;
}

export function createCrtAudioController(): CrtAudioController {
	let context: AudioContext | null = null;
	let masterGain: GainNode | null = null;
	let ambientNoiseBuffer: AudioBuffer | null = null;
	let stopNodes: (() => void) | null = null;
	let stopAlert: (() => void) | null = null;
	let flutterTimer: number | undefined;

	function cancelAlert() {
		const cleanupAlert = stopAlert;
		stopAlert = null;
		if (cleanupAlert) {
			try {
				cleanupAlert();
			} catch {
				// Ignore teardown errors when alert nodes have already stopped.
			}
		}
	}

	function stop() {
		const cleanup = stopNodes;
		const activeContext = context;
		const gain = masterGain;

		if (flutterTimer !== undefined) {
			clearInterval(flutterTimer);
			flutterTimer = undefined;
		}
		cancelAlert();
		stopNodes = null;
		context = null;
		masterGain = null;
		ambientNoiseBuffer = null;

		if (gain && activeContext) {
			try {
				gain.gain.cancelScheduledValues(activeContext.currentTime);
				gain.gain.setValueAtTime(0, activeContext.currentTime);
			} catch {
				// Ignore teardown errors when the context is already closed.
			}
		}

		if (cleanup) {
			try {
				cleanup();
			} catch {
				// Ignore node stop errors.
			}
		}

		if (activeContext && activeContext.state !== 'closed') {
			void activeContext.close().catch(() => {});
		}
	}

	function scheduleAlertSequence(
		audioContext: AudioContext,
		master: GainNode,
		noiseBuffer: AudioBuffer
	) {
		cancelAlert();

		const now = audioContext.currentTime + 0.01;
		const alertMaster = audioContext.createGain();
		alertMaster.gain.setValueAtTime(0.11, now);

		const speakerFilter = audioContext.createBiquadFilter();
		speakerFilter.type = 'bandpass';
		speakerFilter.frequency.setValueAtTime(1150, now);
		speakerFilter.Q.setValueAtTime(1.6, now);

		const shaper = audioContext.createWaveShaper();
		shaper.curve = createSoftClipCurve();
		shaper.oversample = '2x';

		shaper.connect(speakerFilter);
		speakerFilter.connect(alertMaster);
		alertMaster.connect(master);

		const stopTargets: Array<{ stop: (when?: number) => void; disconnect: () => void }> = [];

		// 1. Three stepped telemetry header bursts with dead-air gaps.
		const burstOsc = audioContext.createOscillator();
		burstOsc.type = 'square';
		const burstOscGain = audioContext.createGain();
		burstOscGain.gain.setValueAtTime(0, now);

		const burstNoise = audioContext.createBufferSource();
		burstNoise.buffer = noiseBuffer;
		burstNoise.loop = true;
		const burstNoiseGain = audioContext.createGain();
		burstNoiseGain.gain.setValueAtTime(0, now);

		const burstStarts = [0.0, 0.36, 0.72];
		const burstLength = 0.2;
		const carriers = HORROR_ALERT_CONFIG.burstCarrierHz;

		for (let b = 0; b < burstStarts.length; b += 1) {
			const t0 = now + burstStarts[b];
			const t1 = t0 + burstLength;
			burstOscGain.gain.setValueAtTime(0.62, t0);
			burstOscGain.gain.setValueAtTime(0, t1);
			burstNoiseGain.gain.setValueAtTime(0.28, t0);
			burstNoiseGain.gain.setValueAtTime(0, t1);

			const stepDuration = 0.032;
			for (let s = 0; s * stepDuration < burstLength; s += 1) {
				const freq = carriers[(b * 3 + s) % carriers.length];
				burstOsc.frequency.setValueAtTime(freq, t0 + s * stepDuration);
			}
		}

		// 2. Relay click at 1.08s and cutout click at 3.10s.
		burstNoiseGain.gain.setValueAtTime(0.8, now + 1.08);
		burstNoiseGain.gain.setValueAtTime(0, now + 1.088);
		burstNoiseGain.gain.setValueAtTime(0.85, now + 3.1);
		burstNoiseGain.gain.setValueAtTime(0, now + 3.112);

		burstOsc.connect(burstOscGain);
		burstOscGain.connect(shaper);
		burstNoise.connect(burstNoiseGain);
		burstNoiseGain.connect(shaper);

		burstOsc.start(now);
		burstOsc.stop(now + 1.02);
		burstNoise.start(now);
		burstNoise.stop(now + 3.16);
		stopTargets.push(burstOsc, burstNoise);

		// 3. Sustained fictional off-air alert chord with late tape-drag pitch sag.
		const toneStart = now + 1.32;
		const sagTime = now + 2.45;
		const toneEnd = now + 3.1;

		const toneGate = audioContext.createGain();
		toneGate.gain.setValueAtTime(0, now);
		toneGate.gain.setValueAtTime(1, toneStart);
		toneGate.gain.setValueAtTime(0.82, sagTime);
		toneGate.gain.setValueAtTime(0, toneEnd);
		toneGate.connect(shaper);

		const toneSpecs: Array<{
			freq: number;
			type: OscillatorType;
			weight: number;
		}> = [
			{ freq: HORROR_ALERT_CONFIG.toneFrequenciesHz[0], type: 'sawtooth', weight: 0.42 },
			{ freq: HORROR_ALERT_CONFIG.toneFrequenciesHz[1], type: 'triangle', weight: 0.45 },
			{ freq: HORROR_ALERT_CONFIG.toneFrequenciesHz[2], type: 'sine', weight: 0.16 }
		];

		for (const spec of toneSpecs) {
			const osc = audioContext.createOscillator();
			osc.type = spec.type;
			osc.frequency.setValueAtTime(spec.freq, toneStart);
			osc.frequency.setValueAtTime(spec.freq - HORROR_ALERT_CONFIG.toneSagHz, sagTime);

			const oscGain = audioContext.createGain();
			oscGain.gain.setValueAtTime(spec.weight, toneStart);
			osc.connect(oscGain);
			oscGain.connect(toneGate);

			osc.start(toneStart);
			osc.stop(toneEnd + 0.02);
			stopTargets.push(osc);
		}

		const autoCleanupTimer = window.setTimeout(() => {
			if (stopAlert === cleanupFn) {
				stopAlert = null;
			}
		}, 3250);

		const cleanupFn = () => {
			clearTimeout(autoCleanupTimer);
			try {
				alertMaster.gain.cancelScheduledValues(audioContext.currentTime);
				alertMaster.gain.setValueAtTime(0, audioContext.currentTime);
			} catch {
				// Ignore gain errors if the context is closing.
			}
			for (const node of stopTargets) {
				try {
					node.stop();
				} catch {
					// Ignore already-stopped nodes.
				}
				try {
					node.disconnect();
				} catch {
					// Ignore disconnect errors.
				}
			}
			try {
				alertMaster.disconnect();
			} catch {
				// Ignore disconnect errors.
			}
		};

		stopAlert = cleanupFn;
	}

	async function start(options: { playAlert?: boolean } = {}): Promise<boolean> {
		const { playAlert = true } = options;
		if (typeof window === 'undefined') return false;
		const AudioCtx =
			window.AudioContext ||
			(window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
		if (!AudioCtx) return false;

		stop();

		try {
			const audioContext = new AudioCtx();
			if (audioContext.state === 'suspended') {
				await audioContext.resume();
			}

			const master = audioContext.createGain();
			master.gain.setValueAtTime(0, audioContext.currentTime);
			master.gain.linearRampToValueAtTime(1, audioContext.currentTime + 0.02);
			master.connect(audioContext.destination);

			// Mains CRT hum (58 Hz + faint 116 Hz harmonic) softly low-passed.
			const lowPass = audioContext.createBiquadFilter();
			lowPass.type = 'lowpass';
			lowPass.frequency.value = 210;
			lowPass.connect(master);

			const humFundamental = audioContext.createOscillator();
			humFundamental.type = 'sine';
			humFundamental.frequency.value = 58;
			const humGain = audioContext.createGain();
			humGain.gain.value = 0.026;
			humFundamental.connect(humGain);
			humGain.connect(lowPass);

			const humHarmonic = audioContext.createOscillator();
			humHarmonic.type = 'triangle';
			humHarmonic.frequency.value = 116;
			const harmonicGain = audioContext.createGain();
			harmonicGain.gain.value = 0.01;
			humHarmonic.connect(harmonicGain);
			harmonicGain.connect(lowPass);

			// Tape hiss with sparse magnetic crackle impulses and stepped dropout modulation.
			const sampleCount = audioContext.sampleRate * 2;
			const noiseBuffer = audioContext.createBuffer(1, sampleCount, audioContext.sampleRate);
			const samples = noiseBuffer.getChannelData(0);
			for (let index = 0; index < sampleCount; index += 1) {
				let sample = (Math.random() * 2 - 1) * 0.45;
				if (Math.random() < 0.0012) {
					sample = Math.random() < 0.5 ? 0.95 : -0.95;
				}
				samples[index] = sample;
			}

			const noiseSource = audioContext.createBufferSource();
			noiseSource.buffer = noiseBuffer;
			noiseSource.loop = true;

			const bandPass = audioContext.createBiquadFilter();
			bandPass.type = 'bandpass';
			bandPass.frequency.value = 1350;
			bandPass.Q.value = 0.9;

			const hissGain = audioContext.createGain();
			hissGain.gain.setValueAtTime(HISS_GAIN_STEPS[0], audioContext.currentTime);

			let stepIndex = 0;
			flutterTimer = window.setInterval(() => {
				stepIndex = (stepIndex + 1) % HISS_GAIN_STEPS.length;
				try {
					hissGain.gain.setValueAtTime(HISS_GAIN_STEPS[stepIndex], audioContext.currentTime);
				} catch {
					// Ignore gain updates during teardown.
				}
			}, 320);

			noiseSource.connect(bandPass);
			bandPass.connect(hissGain);
			hissGain.connect(master);

			humFundamental.start();
			humHarmonic.start();
			noiseSource.start();

			context = audioContext;
			masterGain = master;
			ambientNoiseBuffer = noiseBuffer;
			stopNodes = () => {
				humFundamental.stop();
				humHarmonic.stop();
				noiseSource.stop();
			};

			if (playAlert) {
				scheduleAlertSequence(audioContext, master, noiseBuffer);
			}
			return true;
		} catch {
			stop();
			return false;
		}
	}

	async function triggerAlert(): Promise<boolean> {
		if (!context || !masterGain || !ambientNoiseBuffer || context.state === 'closed') {
			return start({ playAlert: true });
		}
		try {
			if (context.state === 'suspended') {
				await context.resume();
			}
			scheduleAlertSequence(context, masterGain, ambientNoiseBuffer);
			return true;
		} catch {
			return false;
		}
	}

	return { start, triggerAlert, stop };
}
