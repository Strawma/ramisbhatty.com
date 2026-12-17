import { contact, site } from '#lib/data/config.ts';

export type OpenGraphType = 'website' | 'article';

export interface PageMetaInput {
	title?: string;
	description: string;
	pathname: string;
	type?: OpenGraphType;
	robots?: string;
	publishedAt?: string;
	updatedAt?: string;
	tags?: string[];
	image?: string;
	imageAlt?: string;
	includeSocial?: boolean;
}

export interface ResolvedPageMeta {
	documentTitle: string;
	socialTitle: string;
	description: string;
	robots?: string;
	siteName: string;
	locale: string;
	type: OpenGraphType;
	url: string;
	twitterCard: 'summary' | 'summary_large_image';
	image?: string;
	imageAlt?: string;
	publishedTime?: string;
	modifiedTime?: string;
	tags: string[];
	includeSocial: boolean;
}

const ISO_DATE_PREFIX = /^(\d{4})-(\d{2})-(\d{2})(?:$|T.+)/;

export function normalizeCanonicalPath(pathname: string): string {
	const trimmed = pathname.trim();
	const withLeadingSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
	const stripped = withLeadingSlash.replace(/\/+$/, '');
	return stripped || '/';
}

export function buildCanonicalUrl(pathname: string): string {
	return new URL(normalizeCanonicalPath(pathname), `${site.origin}/`).href;
}

export function formatPageTitle(title?: string): string {
	const trimmed = title?.trim();
	if (!trimmed || trimmed === contact.name) return contact.name;
	return `${trimmed} | ${contact.name}`;
}

export function resolveSocialTitle(title?: string): string {
	return title?.trim() || contact.name;
}

export function isIsoDateString(value?: string): value is string {
	if (!value) return false;
	const trimmed = value.trim();
	const match = ISO_DATE_PREFIX.exec(trimmed);
	if (!match) return false;

	const year = Number(match[1]);
	const month = Number(match[2]);
	const day = Number(match[3]);
	const parsed = new Date(Date.UTC(year, month - 1, day));

	if (
		parsed.getUTCFullYear() !== year ||
		parsed.getUTCMonth() !== month - 1 ||
		parsed.getUTCDate() !== day
	) {
		return false;
	}

	if (trimmed.length > 10) {
		return !Number.isNaN(Date.parse(trimmed));
	}

	return true;
}

export function resolveAbsoluteAssetUrl(urlOrPath: string): string {
	if (/^https?:\/\//i.test(urlOrPath)) return urlOrPath;
	return new URL(urlOrPath, `${site.origin}/`).href;
}

export function buildPageMeta(input: PageMetaInput): ResolvedPageMeta {
	const type = input.type ?? 'website';
	const includeSocial = input.includeSocial ?? true;
	const rawImage = input.image?.trim();
	const image = rawImage ? resolveAbsoluteAssetUrl(rawImage) : undefined;
	const imageAlt = image && input.imageAlt?.trim() ? input.imageAlt.trim() : undefined;
	const twitterCard = image ? 'summary_large_image' : 'summary';

	const publishedAt = input.publishedAt?.trim();
	const updatedAt = input.updatedAt?.trim();
	const publishedTime =
		type === 'article' && isIsoDateString(publishedAt) ? publishedAt : undefined;
	const modifiedTime = type === 'article' && isIsoDateString(updatedAt) ? updatedAt : undefined;
	const tags = type === 'article' ? (input.tags ?? []).map((t) => t.trim()).filter(Boolean) : [];

	return {
		documentTitle: formatPageTitle(input.title),
		socialTitle: resolveSocialTitle(input.title),
		description: input.description.trim(),
		robots: input.robots?.trim() || undefined,
		siteName: contact.name,
		locale: 'en_GB',
		type,
		url: buildCanonicalUrl(input.pathname),
		twitterCard,
		image,
		imageAlt,
		publishedTime,
		modifiedTime,
		tags,
		includeSocial
	};
}
