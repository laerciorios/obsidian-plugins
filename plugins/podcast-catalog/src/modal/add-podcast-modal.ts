import { ButtonComponent, Modal, Notice, TFile } from 'obsidian';
import { CLS, FOLLOWING_STATUS } from '../constants';
import { describeFailure } from '../feeds/errors';
import { isHttps } from '../feeds/http';
import { t } from '../i18n';
import type { CatalogContext, FeedRecord } from '../types';
import { coverSource, renderCover } from '../ui/cover';
import { infoRow, textRow } from '../ui/form';
import { modEnterLabel, renderInstructions } from '../ui/instructions';
import { renderError, renderLoading } from '../ui/states';
import { rememberDownload } from '../vault/covers';
import { reportFailure } from '../vault/notes';
import { createPodcastNote, siteLine } from '../vault/podcast-note';
import { findPodcastByFeed, readPodcasts } from '../vault/podcasts';
import { coverFileRow } from './cover-file';
import { NewPodcastBlock } from './new-podcast-block';

/**
 * "Add podcast": read a feed typed by the user, then create the podcast note
 * (`following`) with the channel's title, cover (a link, or a file in the
 * covers folder) and site. Its cache is saved, so its episodes are suggested
 * from then on.
 */
export class AddPodcastModal extends Modal {
	private url = '';
	private record: FeedRecord | null = null;
	private block: NewPodcastBlock | null = null;
	private bodyEl: HTMLElement | null = null;
	private inputEl: HTMLInputElement | null = null;
	private saving = false;
	private reading = 0;
	/** Save the channel cover as a file (the last choice made in a form). */
	private download: boolean;

	constructor(private readonly context: CatalogContext) {
		super(context.app);
		this.download = context.settings.downloadCovers;
		this.scope.register([], 'Enter', (evt) => {
			if (evt.isComposing || evt.targetNode !== this.inputEl) return true;
			void this.read();
			return false;
		});
		this.scope.register(['Mod'], 'Enter', () => {
			void this.create();
			return false;
		});
	}

	onOpen(): void {
		this.modalEl.addClass(CLS.modal);
		this.setTitle(t('addPodcast.title'));
		const { contentEl } = this;
		const form = contentEl.createDiv({ cls: CLS.form });
		const { setting, control } = textRow(form, {
			name: t('addPodcast.feed.name'),
			desc: t('addPodcast.feed.desc'),
			value: '',
			placeholder: 'https://',
			onChange: (value) => {
				this.url = value.trim();
			},
		});
		this.inputEl = control.inputEl;
		new ButtonComponent(setting.controlEl).setButtonText(t('addPodcast.read')).onClick(() => void this.read());
		this.bodyEl = contentEl.createDiv();
		renderInstructions(contentEl, [
			{ command: '↵', purpose: t('addPodcast.read') },
			{ command: modEnterLabel(), purpose: t('modal.instructions.submit') },
			{ command: 'esc', purpose: t('modal.instructions.close') },
		]);
	}

	open(): void {
		super.open();
		this.inputEl?.focus();
	}

	onClose(): void {
		this.reading++;
		this.contentEl.empty();
	}

	private async read(): Promise<void> {
		const body = this.bodyEl;
		const url = this.url;
		if (!body || !url) return;
		body.empty();
		this.block = null;
		this.record = null;
		const { app, settings, feeds } = this.context;
		const known = findPodcastByFeed(readPodcasts(app, settings.folder), url);
		if (known) {
			renderError(body, t('addPodcast.known', { name: known.title }));
			new ButtonComponent(body).setButtonText(t('addPodcast.openKnown')).onClick(() => this.openPath(known.path));
			return;
		}
		if (!isHttps(url)) {
			renderError(body, t('search.pasteInsecure'));
			return;
		}
		feeds.allow(url);
		renderLoading(body, t('search.pasteLoading'));
		const reading = ++this.reading;
		const record = await feeds.refresh(url);
		if (reading !== this.reading) return;
		body.empty();
		if (record.error) {
			renderError(body, describeFailure(record.error), () => void this.read());
			return;
		}
		this.record = record;
		this.renderPodcast(body, record);
	}

	private renderPodcast(body: HTMLElement, record: FeedRecord): void {
		const { channel } = record;
		const preview = infoRow(body, { name: channel.title || this.url, desc: t('addPodcast.found', { count: record.items.length }) });
		renderCover(preview.controlEl.createDiv({ cls: CLS.preview }), coverSource(this.app, channel.image));
		const site = siteLine(channel.link);
		if (site) preview.descEl.createDiv({ text: channel.link });
		this.block = new NewPodcastBlock(
			{ name: channel.title, topics: '', programs: '', feedUrl: this.url },
			{ status: FOLLOWING_STATUS, cover: channel.image, site: channel.link, feedField: 'fixed' },
		);
		this.block.render(body, null);
		if (channel.image) {
			coverFileRow(body, this.download, t('form.coverFile.descPodcast'), (download) => {
				this.download = download;
				rememberDownload(this.context, download);
			});
		}
		const actions = body.createDiv({ cls: ['modal-button-container', CLS.actions] });
		new ButtonComponent(actions)
			.setButtonText(t('addPodcast.create'))
			.setCta()
			.onClick(() => void this.create());
		this.block.focus();
	}

	private async create(): Promise<void> {
		const block = this.block;
		if (this.saving || !block || !this.record || !block.validate()) return;
		const { app, settings, feeds } = this.context;
		this.saving = true;
		try {
			const draft = block.draft();
			const result = await createPodcastNote(app, settings, draft, { downloadCover: this.download });
			await feeds.persist(draft.feedUrl);
			if (result.status === 'created') new Notice(t('notice.podcastCreated', { name: result.podcast.title }));
			this.openPath(result.podcast.path);
		} catch (error) {
			reportFailure('notice.podcastFailed', error);
		} finally {
			this.saving = false;
		}
	}

	private openPath(path: string): void {
		this.close();
		const file = this.app.vault.getFileByPath(path);
		if (file instanceof TFile) void this.app.workspace.getLeaf(false).openFile(file);
	}
}
