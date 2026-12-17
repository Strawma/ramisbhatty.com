<script lang="ts">
	// The manager owns the browser-only canvas loop. Child Bouncer components register their
	// configuration through context so physics and cleanup stay in one lifecycle.
	import { onMount, setContext, type Snippet } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';

	let canvas = $state<HTMLCanvasElement>();

	let {
		fps = 60,
		speedMultiplier = 1,
		canvasFilter = '',
		pixelated = false,
		choppy = false,
		children
	}: {
		fps?: number;
		speedMultiplier?: number;
		canvasFilter?: string;
		pixelated?: boolean;
		choppy?: boolean;
		children?: Snippet;
	} = $props();

	let viewportWidth = $state(0);
	let viewportHeight = $state(0);

	// ── Types ────────────────────────────────────────────

	interface BouncerConfig {
		id: string;
		size: number;
		speed: number;
		color: string;
		imageSrc: string | null;
	}

	interface Bouncer extends BouncerConfig {
		x: number;
		y: number;
		vx: number;
		vy: number;
		image: HTMLImageElement | null;
		initialized: boolean;
	}

	export interface BouncerManagerContext {
		registerBouncer: (config: BouncerConfig) => () => void;
	}

	// ── State ────────────────────────────────────────────

	const bouncers: Bouncer[] = [];
	const imageCache = new SvelteMap<string, HTMLImageElement>();

	function loadImage(src: string): Promise<HTMLImageElement> {
		// Several bouncers often share one image, so load it once and reuse the decoded element.
		const cached = imageCache.get(src);
		if (cached) return Promise.resolve(cached);

		return new Promise((resolve, reject) => {
			const img = new Image();
			img.onload = () => {
				imageCache.set(src, img);
				resolve(img);
			};
			img.onerror = reject;
			img.src = src;
		});
	}

	// ── Context ──────────────────────────────────────────

	setContext<BouncerManagerContext>('bouncerManager', {
		registerBouncer: (config) => {
			const bouncer: Bouncer = {
				...config,
				x: 0,
				y: 0,
				vx: 0,
				vy: 0,
				image: null,
				initialized: false // manager will position once it has dimensions
			};

			if (config.imageSrc) {
				loadImage(config.imageSrc).then((img) => {
					bouncer.image = img;
				});
			}

			bouncers.push(bouncer);

			return () => {
				const idx = bouncers.findIndex((b) => b.id === bouncer.id);
				if (idx !== -1) bouncers.splice(idx, 1);
			};
		}
	});

	// ── Helpers ──────────────────────────────────────────

	function getRadius(b: Bouncer): number {
		return b.size * Math.min(viewportWidth, viewportHeight);
	}

	function initBouncer(b: Bouncer) {
		const radius = getRadius(b);
		b.x = Math.random() * (viewportWidth - radius * 2) + radius;
		b.y = Math.random() * (viewportHeight - radius * 2) + radius;

		const adjustedSpeed = b.speed / fps;
		b.vx = (Math.random() - 0.5) * adjustedSpeed;
		b.vy = (Math.random() - 0.5) * adjustedSpeed;
		b.initialized = true;
	}

	// ── Physics ──────────────────────────────────────────

	function updatePhysics() {
		const w = viewportWidth;
		const h = viewportHeight;
		if (w === 0 || h === 0) return;

		for (const b of bouncers) {
			if (!b.initialized) initBouncer(b);

			const r = getRadius(b);

			b.x += b.vx * speedMultiplier;
			b.y += b.vy * speedMultiplier;

			if (b.x - r < 0) {
				b.vx = Math.abs(b.vx);
				b.x = r;
			} else if (b.x + r > w) {
				b.vx = -Math.abs(b.vx);
				b.x = w - r;
			}
			if (b.y - r < 0) {
				b.vy = Math.abs(b.vy);
				b.y = r;
			} else if (b.y + r > h) {
				b.vy = -Math.abs(b.vy);
				b.y = h - r;
			}
		}

		// Collisions
		for (let i = 0; i < bouncers.length; i++) {
			for (let j = i + 1; j < bouncers.length; j++) {
				const a = bouncers[i];
				const b = bouncers[j];
				const ra = getRadius(a);
				const rb = getRadius(b);
				const dx = b.x - a.x;
				const dy = b.y - a.y;
				const dist = Math.sqrt(dx * dx + dy * dy);
				const minDist = ra + rb;

				if (dist < minDist && dist > 0) {
					const nx = dx / dist;
					const ny = dy / dist;
					const overlap = (minDist - dist) / 2;

					a.x -= overlap * nx;
					a.y -= overlap * ny;
					b.x += overlap * nx;
					b.y += overlap * ny;

					const dvx = a.vx - b.vx;
					const dvy = a.vy - b.vy;
					const dot = dvx * nx + dvy * ny;

					a.vx -= dot * nx;
					a.vy -= dot * ny;
					b.vx += dot * nx;
					b.vy += dot * ny;
				}
			}
		}
	}

	// ── Rendering ────────────────────────────────────────

	let renderFrame = 0;

	function render(ctx: CanvasRenderingContext2D, reduceMotion: boolean) {
		ctx.clearRect(0, 0, viewportWidth, viewportHeight);
		ctx.imageSmoothingEnabled = !pixelated;
		renderFrame += 1;

		for (let index = 0; index < bouncers.length; index += 1) {
			const b = bouncers[index];
			if (!b.initialized) continue;

			const r = getRadius(b);
			let drawX = b.x;
			let drawY = b.y;
			const isTearFrame = choppy && !reduceMotion && (renderFrame + index * 3) % 7 === 0;
			if (choppy && !reduceMotion) {
				drawX = Math.round(drawX / 10) * 10;
				drawY = Math.round(drawY / 10) * 10;
			}

			if (b.image) {
				if (isTearFrame && b.image.naturalWidth > 0 && b.image.naturalHeight > 0) {
					const iw = b.image.naturalWidth;
					const ih = b.image.naturalHeight;
					const halfH = Math.floor(ih / 2);
					const tearOffset = (renderFrame + index) % 2 === 0 ? 14 : -14;
					ctx.drawImage(b.image, 0, 0, iw, halfH, drawX - r + tearOffset, drawY - r, r * 2, r);
					ctx.drawImage(b.image, 0, halfH, iw, ih - halfH, drawX - r - tearOffset, drawY, r * 2, r);
				} else {
					ctx.drawImage(b.image, drawX - r, drawY - r, r * 2, r * 2);
				}
			} else if (b.color) {
				ctx.beginPath();
				ctx.arc(drawX, drawY, r, 0, Math.PI * 2);
				ctx.fillStyle = b.color;
				ctx.fill();
			}
		}
	}

	// ── Lifecycle ────────────────────────────────────────

	onMount(() => {
		const ctx = canvas!.getContext('2d')!;
		const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');

		function handleResize() {
			viewportWidth = window.innerWidth;
			viewportHeight = window.innerHeight;
			canvas!.width = viewportWidth;
			canvas!.height = viewportHeight;
		}

		handleResize();
		window.addEventListener('resize', handleResize);

		let animFrame: number;
		let lastTime = 0;
		let frameStep = 0;

		function loop(timestamp: number) {
			animFrame = requestAnimationFrame(loop);
			const frameInterval = 1000 / Math.max(1, fps);
			// requestAnimationFrame follows the display refresh rate; this interval keeps the simulation
			// deliberately cheap and preserves the intentionally choppy retro effect.
			if (timestamp - lastTime < frameInterval) return;
			lastTime = timestamp;
			frameStep += 1;
			const holdFrame = choppy && (frameStep % 4 === 0 || frameStep % 7 === 0);
			if (!motionPreference.matches && !holdFrame) updatePhysics();
			render(ctx, motionPreference.matches);
		}

		animFrame = requestAnimationFrame(loop);

		return () => {
			cancelAnimationFrame(animFrame);
			window.removeEventListener('resize', handleResize);
		};
	});
</script>

<!-- Canvas sits between background and content -->
<canvas
	bind:this={canvas}
	class="pointer-events-none fixed inset-0 z-10"
	style:filter={canvasFilter || undefined}
	style:image-rendering={pixelated ? 'pixelated' : undefined}
	aria-hidden="true"
></canvas>

<!-- Bouncer registrations (render nothing visible) -->
{#if children}
	{@render children()}
{/if}
