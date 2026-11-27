import { announcedSize, coverLink, downloadImage, findCover, fitImage, isWebUrl, moveToTrash, noteSlug, placeCover, seriesSlug } from '@obsidian-plugins/covers';
import type { CoverImage, PlacedCover } from '@obsidian-plugins/covers';
import { Notice } from 'obsidian';
import type { App, TFile } from 'obsidian';
import { DOWNLOAD_CONCURRENCY } from '../constants';
import { formatSize } from '../format';
import type { GuardHost } from '../host';
import { t } from '../i18n';
import { confirmMoves } from '../ui/confirm-modal';
import { logError } from '../vault/files';
import type { Rules } from '../vault/rules';

/** A note whose cover property is a web link. */
export interface ExternalCover {
	note: TFile;
	url: string;
}

/** One cover file to obtain, and the notes that will link to it. */
export interface DownloadJob {
	url: string;
	notes: TFile[];
	/** The file is named `<slug>-cover`: a note's slug, or a series slug for the poster its seasons share. */
	slug: string;
	/** The shared series poster already in the vault: used as it is, nothing is downloaded. */
	existing: TFile | null;
	/** Other slugs whose cover is reused when its bytes are the same (a lone season: its series poster). */
	alsoMatch: string[];
}

/**
 * Notes (outside ignored folders) whose cover property is an http(s) link,
 * sorted by path. Lists and other values are left alone, and so are notes
 * whose name gives no slug ("???").
 */
export function externalCovers(app: App, rules: Rules, property: string): ExternalCover[] {
	if (!property) return [];
	const found: ExternalCover[] = [];
	for (const note of app.vault.getMarkdownFiles()) {
		if (rules.isIgnored(note.path) || !noteSlug(note.path)) continue;
		const value = app.metadataCache.getFileCache(note)?.frontmatter?.[property] as unknown;
		if (typeof value === 'string' && isWebUrl(value)) found.push({ note, url: value.trim() });
	}
	return found.sort((a, b) => a.note.path.localeCompare(b.note.path));
}

/**
 * The files to obtain. Seasons of one series with the same link use the
 * series poster: one `<series slug>-cover`, reused when it already exists.
 * Every other note gets `<note slug>-cover`; a lone season also reuses its
 * series poster when the bytes are the same.
 */
export function planDownloads(app: App, covers: readonly ExternalCover[], folder: string): DownloadJob[] {
	const byUrl = new Map<string, TFile[]>();
	for (const { note, url } of covers) byUrl.set(url, [...(byUrl.get(url) ?? []), note]);
	const jobs: DownloadJob[] = [];
	for (const [url, notes] of byUrl) {
		const bySeries = new Map<string, TFile[]>();
		for (const note of notes) {
			const series = seriesSlug(noteSlug(note.path));
			if (series) bySeries.set(series, [...(bySeries.get(series) ?? []), note]);
			else jobs.push({ url, notes: [note], slug: noteSlug(note.path), existing: null, alsoMatch: [] });
		}
		for (const [series, seasons] of bySeries) {
			const [season] = seasons;
			if (seasons.length > 1) jobs.push({ url, notes: seasons, slug: series, existing: findCover(app, series, folder), alsoMatch: [] });
			else if (season) jobs.push({ url, notes: [season], slug: noteSlug(season.path), existing: null, alsoMatch: [series] });
		}
	}
	return jobs.sort((a, b) => (a.notes[0]?.path ?? '').localeCompare(b.notes[0]?.path ?? ''));
}

/** Run `task` on every item, at most `limit` at a time. */
async function eachLimit<T>(items: readonly T[], limit: number, task: (item: T) => Promise<void>): Promise<void> {
	let next = 0;
	const worker = async (): Promise<void> => {
		while (next < items.length) {
			const item = items[next++];
			if (item !== undefined) await task(item);
		}
	};
	await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}

/**
 * "Download external covers": every note whose cover is a link gets the image
 * in the covers folder and links to it, with the rules of the covers package
 * (size, shared series poster, identical files reused). The number of notes,
 * of files to download and their size are shown first, and nothing happens
 * without confirmation.
 */
export class DownloadCovers {
	private running = false;

	constructor(private readonly host: GuardHost) {}

	async run(): Promise<void> {
		if (this.running) {
			new Notice(t('notice.download.running'));
			return;
		}
		this.running = true;
		try {
			await this.execute();
		} finally {
			this.running = false;
		}
	}

	private get folder(): string {
		const { coversFolder, folder } = this.host.settings;
		return coversFolder || folder;
	}

	private async execute(): Promise<void> {
		const { app, rules, settings } = this.host;
		const property = settings.coverProperty;
		if (!property) {
			new Notice(t('notice.download.noProperty'));
			return;
		}
		const covers = externalCovers(app, rules, property);
		if (covers.length === 0) {
			new Notice(t('notice.download.none'));
			return;
		}
		const jobs = planDownloads(app, covers, this.folder);
		if (await this.confirm(jobs, covers.length)) await this.download(jobs, property);
	}

	/** Ask, with the number of notes, of images to download and the size the servers announce. */
	private async confirm(jobs: DownloadJob[], notes: number): Promise<boolean> {
		const urls = [...new Set(jobs.filter((job) => !job.existing).map((job) => job.url))];
		const checking = new Notice(t('notice.download.checking', { count: urls.length }), 0);
		const sizes: (number | null)[] = [];
		try {
			await eachLimit(urls, DOWNLOAD_CONCURRENCY, async (url) => {
				sizes.push(await announcedSize(url));
			});
		} finally {
			checking.hide();
		}
		const known = sizes.filter((size): size is number => size !== null);
		const unknown = sizes.length - known.length;
		const total = formatSize(known.reduce((sum, size) => sum + size, 0));
		const size =
			urls.length === 0
				? ''
				: known.length === 0
					? t('modal.download.sizeUnknown')
					: unknown > 0
						? t('modal.download.sizePartial', { size: total, count: unknown })
						: t('modal.download.size', { size: total });
		const reused = ` (${t('modal.download.reused')})`;
		return confirmMoves(this.host.app, {
			title: t('modal.download.title'),
			message: [t('modal.download.message', { notes, files: urls.length, folder: this.folder }), size].filter(Boolean).join(' '),
			items: jobs.flatMap((job) =>
				job.notes.map((note) => ({ from: note.path, to: job.existing ? `${job.existing.name}${reused}` : `${job.slug}-cover` })),
			),
			confirm: t('modal.download.confirm'),
		});
	}

	private async download(jobs: DownloadJob[], property: string): Promise<void> {
		const total = jobs.length;
		const notice = new Notice(t('notice.download.progress', { done: 0, total }), 0);
		const stats = { done: 0, notes: 0, files: 0, bytes: 0, failed: 0 };
		// One download per link, even when several jobs share it.
		const images = new Map<string, Promise<CoverImage>>();
		const imageOf = (url: string): Promise<CoverImage> => {
			let image = images.get(url);
			if (!image) {
				image = downloadImage(url).then((downloaded) => fitImage(downloaded.data, downloaded.contentType, downloaded.url));
				images.set(url, image);
			}
			return image;
		};
		// Downloads run side by side; saving is one at a time, so two jobs never take the same name.
		let queue: Promise<unknown> = Promise.resolve();
		const exclusive = <T>(task: () => Promise<T>): Promise<T> => {
			const run = queue.then(task);
			queue = run.catch(() => undefined);
			return run;
		};
		await eachLimit(jobs, DOWNLOAD_CONCURRENCY, async (job) => {
			try {
				const placed: PlacedCover = job.existing
					? { file: job.existing, created: false }
					: await imageOf(job.url).then((image) => exclusive(() => placeCover(this.host.app, image, this.folder, job.slug, job.alsoMatch)));
				const linked = await exclusive(() => this.link(job, placed, property));
				stats.notes += linked;
				if (placed.created && linked > 0) {
					stats.files++;
					stats.bytes += placed.file.stat.size;
				}
				stats.failed += job.notes.length - linked;
			} catch (error) {
				stats.failed += job.notes.length;
				logError(error);
			}
			stats.done++;
			notice.setMessage(t('notice.download.progress', { done: stats.done, total }));
		});
		notice.hide();
		const summary = t('notice.download.done', { notes: stats.notes, files: stats.files, size: formatSize(stats.bytes) });
		new Notice(stats.failed > 0 ? `${summary}\n${t('notice.download.failed', { count: stats.failed })}` : summary);
	}

	/**
	 * Point each note of the job to the file, if it still has the same link
	 * (edited in the meantime: left alone). A new file no note took goes to
	 * .trash. Returns how many notes now link to it.
	 */
	private async link(job: DownloadJob, placed: PlacedCover, property: string): Promise<number> {
		const { app } = this.host;
		let linked = 0;
		try {
			for (const note of job.notes) {
				await app.fileManager.processFrontMatter(note, (frontmatter: Record<string, unknown>) => {
					const value = frontmatter[property];
					if (typeof value === 'string' && value.trim() === job.url) {
						frontmatter[property] = coverLink(placed.file);
						linked++;
					}
				});
			}
		} finally {
			if (placed.created && linked === 0) await moveToTrash(app, placed.file);
		}
		return linked;
	}
}
