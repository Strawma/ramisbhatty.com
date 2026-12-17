import { describe, expect, it } from 'vitest';
import {
	buildCanonicalUrl,
	buildPageMeta,
	formatPageTitle,
	isIsoDateString,
	normalizeCanonicalPath,
	resolveAbsoluteAssetUrl,
	resolveSocialTitle
} from '../src/lib/seo';

describe('main-site SEO and metadata helpers', () => {
	it('normalizes canonical paths and builds canonical URLs from site config', () => {
		expect(normalizeCanonicalPath('/')).toBe('/');
		expect(normalizeCanonicalPath('  /cv/  ')).toBe('/cv');
		expect(normalizeCanonicalPath('education///')).toBe('/education');
		expect(buildCanonicalUrl('/')).toBe('https://ramisbhatty.com/');
		expect(buildCanonicalUrl('/work/go2-lidar-perception/')).toBe(
			'https://ramisbhatty.com/work/go2-lidar-perception'
		);
	});

	it('formats document and social titles without duplicating the site owner name', () => {
		expect(formatPageTitle()).toBe('Ramis Bhatty');
		expect(formatPageTitle('')).toBe('Ramis Bhatty');
		expect(formatPageTitle('Ramis Bhatty')).toBe('Ramis Bhatty');
		expect(formatPageTitle('Curriculum Vitae')).toBe('Curriculum Vitae | Ramis Bhatty');

		expect(resolveSocialTitle()).toBe('Ramis Bhatty');
		expect(resolveSocialTitle('Ramis Bhatty')).toBe('Ramis Bhatty');
		expect(resolveSocialTitle('Education')).toBe('Education');
	});

	it('validates ISO dates and rejects impossible calendar dates', () => {
		expect(isIsoDateString('2026-11-25')).toBe(true);
		expect(isIsoDateString('2026-11-25T14:30:00Z')).toBe(true);
		expect(isIsoDateString('2026-02-30')).toBe(false);
		expect(isIsoDateString('2026-13-01')).toBe(false);
		expect(isIsoDateString('November 2026')).toBe(false);
		expect(isIsoDateString(undefined)).toBe(false);
	});

	it('resolves asset URLs relative to the canonical origin', () => {
		expect(resolveAbsoluteAssetUrl('/images/preview.png')).toBe(
			'https://ramisbhatty.com/images/preview.png'
		);
		expect(resolveAbsoluteAssetUrl('https://cdn.example.com/card.png')).toBe(
			'https://cdn.example.com/card.png'
		);
	});

	it('builds website and article metadata with social tags and optional image support', () => {
		expect(
			buildPageMeta({
				title: 'Ramis Bhatty',
				description: 'The personal website of Ramis Bhatty: CV and projects.',
				pathname: '/'
			})
		).toEqual({
			documentTitle: 'Ramis Bhatty',
			socialTitle: 'Ramis Bhatty',
			description: 'The personal website of Ramis Bhatty: CV and projects.',
			robots: undefined,
			siteName: 'Ramis Bhatty',
			locale: 'en_GB',
			type: 'website',
			url: 'https://ramisbhatty.com/',
			twitterCard: 'summary',
			image: undefined,
			imageAlt: undefined,
			publishedTime: undefined,
			modifiedTime: undefined,
			tags: [],
			includeSocial: true
		});

		expect(
			buildPageMeta({
				title: 'LiDAR perception for assistive robot dogs',
				description: 'Case study summary.',
				pathname: '/work/go2-lidar-perception/',
				type: 'article',
				publishedAt: '2026-09-15',
				updatedAt: '2026-02-30',
				tags: ['ROS 2', '  ', 'LiDAR'],
				image: '/images/projects/go2/preview.png',
				imageAlt: 'Point cloud preview'
			})
		).toEqual({
			documentTitle: 'LiDAR perception for assistive robot dogs | Ramis Bhatty',
			socialTitle: 'LiDAR perception for assistive robot dogs',
			description: 'Case study summary.',
			robots: undefined,
			siteName: 'Ramis Bhatty',
			locale: 'en_GB',
			type: 'article',
			url: 'https://ramisbhatty.com/work/go2-lidar-perception',
			twitterCard: 'summary_large_image',
			image: 'https://ramisbhatty.com/images/projects/go2/preview.png',
			imageAlt: 'Point cloud preview',
			publishedTime: '2026-09-15',
			modifiedTime: undefined,
			tags: ['ROS 2', 'LiDAR'],
			includeSocial: true
		});

		expect(
			buildPageMeta({
				title: 'Page not found',
				description: 'Not found.',
				pathname: '/missing',
				robots: 'noindex, nofollow',
				includeSocial: false,
				publishedAt: '2026-11-25',
				tags: ['Ignored']
			})
		).toMatchObject({
			documentTitle: 'Page not found | Ramis Bhatty',
			robots: 'noindex, nofollow',
			includeSocial: false,
			publishedTime: undefined,
			tags: []
		});
	});
});
