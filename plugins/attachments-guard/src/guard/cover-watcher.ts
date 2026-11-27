import { Notice, TFile, debounce } from 'obsidian';
import type { TAbstractFile } from 'obsidian';
import { COVER_SETTLE_MS } from '../constants';
import type { GuardHost } from '../host';
import { t } from '../i18n';
import { isCoverNameFor } from '../naming/names';
import { noteSlug } from '../naming/slug';
import { logError, moveFile } from '../vault/files';
import { coverReferrers, coverTarget, linkingFiles } from '../vault/references';

/**
 * Covers follow the vault rule `<slug>-cover.<ext>` in the covers folder:
 * when a note's cover property links to an attachment with a name that does
 * not fit the note, or outside the covers folder, the attachment is renamed
 * and moved there. A name fits when it is the note's slug (an `index.md`:
 * its folder's) or, for a season, its series' (`<series slug>-cover`, the
 * poster the seasons share).
 *
 * Safe by design, because a wrong move undoes the vault's shared covers:
 * - nothing waits on a single edit: notes are checked only after the
 *   metadata cache has been quiet for COVER_SETTLE_MS, so a sequence of edits
 *   (seasons pointed one by one to the series poster) is seen as a whole;
 * - a cover any other note points to (a link anywhere, or its cover property,
 *   even as plain text) is left alone;
 * - nothing ever leaves the covers folder.
 * Only notes that changed are checked (not the whole vault at startup).
 */
export class CoverWatcher {
	/** Notes edited, waiting for their links to be resolved. */
	private readonly changed = new Set<string>();
	/** Notes to check once the cache settles. */
	private readonly ready = new Set<string>();
	private readonly busy = new Set<string>();
	private readonly settle = debounce(() => void this.flush(), COVER_SETTLE_MS, true);

	constructor(private readonly host: GuardHost) {}

	register(): void {
		const { app } = this.host;
		this.host.register(() => this.settle.cancel());
		app.workspace.onLayoutReady(() => {
			this.host.registerEvent(
				app.metadataCache.on('changed', (file) => {
					if (file.extension !== 'md') return;
					this.changed.add(file.path);
					// Any edit postpones every check: the cache is not stable yet.
					this.settle();
				}),
			);
			this.host.registerEvent(
				app.metadataCache.on('resolve', (file) => {
					if (!this.changed.delete(file.path)) return;
					this.ready.add(file.path);
					this.settle();
				}),
			);
			this.host.registerEvent(
				app.vault.on('rename', (file: TAbstractFile) => {
					if (!(file instanceof TFile) || file.extension !== 'md') return;
					this.ready.add(file.path);
					this.settle();
				}),
			);
		});
	}

	private async flush(): Promise<void> {
		const paths = [...this.ready];
		this.ready.clear();
		for (const path of paths) {
			const note = this.host.app.vault.getFileByPath(path);
			if (note) await this.check(note);
		}
	}

	private async check(note: TFile): Promise<void> {
		const { app, settings, rules, planner } = this.host;
		const property = settings.coverProperty;
		if (!settings.organize || !property || rules.isIgnored(note.path)) return;
		const cover = coverTarget(app, note, property);
		if (!rules.isAttachment(cover) || rules.isIgnored(cover.path) || this.busy.has(cover.path)) return;
		const slug = noteSlug(note.path);
		if (!slug) return;
		const home = rules.isCoverHome(cover.path);
		if (home && isCoverNameFor(cover.basename, slug)) return;
		// Shared (two seasons with the series poster, a magazine table and an issue): never touched.
		if (linkingFiles(app, cover).some((source) => source.path !== note.path)) return;
		if (coverReferrers(app, cover, property).some((source) => source.path !== note.path)) return;

		const target = planner.plan({ basename: cover.basename, extension: cover.extension, note, cover: true, self: cover });
		if (target.path === cover.path) return;
		// The covers folder is where covers go, never where they leave from.
		if (home && !rules.isCoverHome(target.path)) return;
		this.busy.add(cover.path);
		try {
			await moveFile(app, cover, target.path);
			new Notice(t('notice.cover', { name: target.name }));
		} catch (error) {
			logError(error);
		} finally {
			this.busy.delete(cover.path);
		}
	}
}
