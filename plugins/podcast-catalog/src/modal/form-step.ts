import { ButtonComponent, DropdownComponent, Notice, Setting, debounce } from 'obsidian';
import { CLS, SEARCH_DEBOUNCE_MS, SPORADIC_STATUS, SUMMARY_HEADING } from '../constants';
import { todayIso } from '../episodes/dates';
import { findEpisodeNote } from '../episodes/duplicate';
import { episodeNoteName, episodePrefix } from '../episodes/filename';
import { splitList } from '../episodes/text';
import { t } from '../i18n';
import type { EpisodeNote, Podcast } from '../types';
import { coverSource, renderCover } from '../ui/cover';
import { infoRow, toggleRow } from '../ui/form';
import { modEnterLabel, renderInstructions } from '../ui/instructions';
import { rememberDownload } from '../vault/covers';
import { createEpisodeNote } from '../vault/episode-note';
import type { EpisodeDraft } from '../vault/episode-note';
import { lineAfter, openAtLine, reportFailure, takenNames } from '../vault/notes';
import { createPodcastNote } from '../vault/podcast-note';
import { readEpisodes } from '../vault/podcasts';
import { coverFileRow } from './cover-file';
import { ExtrasBlock } from './extras-block';
import { FieldSet, checks } from './fields';
import { NewPodcastBlock } from './new-podcast-block';
import { isSubmitKey } from './steps';
import type { FormInput, Step, StepHost } from './steps';

interface FormValues {
	title: string;
	number: string;
	published: string;
	listened: string;
	guests: string;
	topics: string;
	areas: string;
	link: string;
	cover: string;
	name: string;
}

/** Characters a note name cannot have on every platform, or that break links. */
const BAD_NAME = /[\\/:*?"<>|#^[\]]/;

/**
 * The episode form, in the order of the template, filled from the feed item
 * (or empty, by hand). The file name follows the program, number and date
 * until edited. An episode already in the vault replaces "Create note" with
 * "Open the existing note". Mod+Enter creates.
 */
export class FormStep implements Step {
	readonly title = t('form.title');
	private readonly values: FormValues;
	private readonly fields: FieldSet<keyof FormValues>;
	private program: string;
	private readonly original: string;
	/** The podcast of the vault, or null when the form creates one. */
	private readonly podcast: Podcast | null;
	private readonly notes: EpisodeNote[];
	private readonly newPodcast: NewPodcastBlock | null;
	/** From the feed description (feed episodes only). */
	private readonly extras: ExtrasBlock | null;
	private readonly episodeImage: string;
	private readonly podcastCover: string;
	private usePodcastCover: boolean;
	/** Save the covers as files (the episode's, and the new podcast's) instead of links. */
	private download: boolean;
	private nameEdited = false;
	private readonly isTaken: (name: string) => boolean;
	private duplicate: EpisodeNote | null = null;
	private saving = false;
	private active = true;
	private programDropdown: DropdownComponent | null = null;
	private coverRow: Setting | null = null;
	private coverUrlRow: Setting | null = null;
	private coverFileRow: Setting | null = null;
	private previewEl: HTMLElement | null = null;
	private duplicateEl: HTMLElement | null = null;
	private submitButton: ButtonComponent | null = null;
	private readonly recheck = debounce(() => this.identityChanged(), SEARCH_DEBOUNCE_MS, true);

	constructor(
		private readonly host: StepHost,
		input: FormInput,
	) {
		const { app, settings } = host.context;
		this.isTaken = takenNames(app);
		const today = todayIso();
		const episode = input.source === 'feed' ? input.entry.episode : null;
		const newDraft = input.source === 'feed' ? input.newPodcast : null;
		this.podcast = input.source === 'feed' ? (newDraft ? null : input.entry.podcast) : input.podcast;
		this.notes = this.podcast ? host.data.notesOf(this.podcast) : [];
		this.original = episode?.original ?? '';
		this.program = episode?.program ?? '';
		this.episodeImage = episode?.image ?? '';
		this.podcastCover = this.podcast?.cover ?? newDraft?.cover ?? '';
		const remembered = this.podcast ? settings.covers[this.podcast.path] : undefined;
		this.usePodcastCover = this.episodeImage ? remembered === 'podcast' : true;
		this.download = settings.downloadCovers;
		this.values = {
			title: episode?.title ?? '',
			number: episode?.number === null || episode?.number === undefined ? '' : String(episode.number),
			published: episode?.published ?? '',
			listened: today,
			guests: '',
			topics: (this.podcast?.topics ?? newDraft?.topics ?? []).join(', '),
			areas: (this.podcast?.areas ?? []).join(', '),
			link: episode?.link ?? '',
			cover: this.episodeImage,
			name: '',
		};
		this.extras =
			input.source === 'feed'
				? new ExtrasBlock(
						host,
						{
							feedUrl: input.entry.podcast.feedUrl,
							key: input.entry.episode.key,
							original: input.entry.episode.original,
							description: input.entry.episode.description,
							choice: (this.podcast ? settings.extras[this.podcast.path] : undefined) ?? { description: true, chapters: true },
						},
						(guests) => {
							if (!this.values.guests.trim() && guests.length > 0) this.fields.fill('guests', guests.join(', '));
						},
					)
				: null;
		this.values.guests = this.extras?.guests.join(', ') ?? '';
		this.fields = new FieldSet(this.values);
		this.newPodcast = this.podcast
			? null
			: new NewPodcastBlock(
					{ name: newDraft?.name ?? '', topics: (newDraft?.topics ?? []).join(', '), programs: '', feedUrl: newDraft?.feedUrl ?? '' },
					{
						status: newDraft?.status ?? SPORADIC_STATUS,
						cover: newDraft?.cover ?? '',
						site: newDraft?.site ?? '',
						feedField: newDraft ? 'fixed' : 'editable',
						onProgramsChange: () => this.fillPrograms(),
						onNameChange: () => {
							this.recheck();
						},
					},
				);
		this.values.name = this.computedName();
	}

	render(el: HTMLElement): void {
		this.duplicateEl = el.createDiv({ cls: CLS.duplicate, attr: { role: 'alert' } });
		const form = el.createDiv({ cls: CLS.form });
		if (this.newPodcast) this.newPodcast.render(form, t('form.newPodcast'));
		else if (this.podcast) infoRow(form, { name: t('form.podcast') }, this.podcast.title);

		const onIdentity = (): void => {
			this.recheck();
		};
		const title = this.fields.add(form, 'title', { name: t('form.title.name') }, [checks.required], onIdentity);
		if (this.original) title.setting.descEl.createDiv({ cls: CLS.original, text: t('form.original', { title: this.original }) });
		this.renderProgram(form);
		this.fields.add(form, 'number', { name: t('form.number.name'), type: 'number', min: 1 }, [checks.number], onIdentity);
		this.fields.add(form, 'published', { name: t('form.published.name'), type: 'date' }, [checks.date], onIdentity);
		this.fields.add(form, 'listened', { name: t('form.listened.name'), type: 'date' }, [checks.date], onIdentity);
		this.fields.add(form, 'guests', { name: t('form.guests.name'), desc: t(this.values.guests ? 'form.guests.found' : 'form.guests.desc') });
		this.fields.add(form, 'topics', { name: t('form.topics.name'), desc: t('form.topics.desc') });
		this.fields.add(form, 'areas', { name: t('form.areas.name'), desc: t('form.areas.desc') });
		this.fields.add(form, 'link', { name: t('form.link.name'), desc: t('form.link.desc') }, [checks.url], onIdentity);
		this.renderCover(form);
		if (this.extras) {
			new Setting(form).setName(t('form.extras.heading')).setHeading();
			this.extras.render(form);
		}
		this.fields.add(form, 'name', { name: t('form.name.name'), desc: t('form.name.desc') }, [checks.required, (value) => this.checkName(value)], () => {
			this.nameEdited = true;
		});

		const actions = el.createDiv({ cls: ['modal-button-container', CLS.actions] });
		new ButtonComponent(actions).setButtonText(t('modal.back')).onClick(() => this.host.back());
		this.submitButton = new ButtonComponent(actions).setCta().onClick(() => void this.submit());
		renderInstructions(el, [
			{ command: modEnterLabel(), purpose: t('modal.instructions.submit') },
			{ command: 'esc', purpose: t('modal.instructions.close') },
		]);
		this.identityChanged();
	}

	focus(): void {
		if (this.newPodcast && !this.newPodcast.name) this.newPodcast.focus();
		else this.fields.focus('title');
	}

	onKey(evt: KeyboardEvent): boolean {
		if (!isSubmitKey(evt)) return false;
		void this.submit();
		return true;
	}

	destroy(): void {
		this.active = false;
		this.recheck.cancel();
		this.extras?.destroy();
	}

	private renderProgram(form: HTMLElement): void {
		const setting = infoRow(form, { name: t('form.program.name'), desc: t('form.program.desc') });
		this.programDropdown = new DropdownComponent(setting.controlEl).onChange((value) => {
			this.program = value;
			this.identityChanged();
		});
		this.fillPrograms();
	}

	/** The programs of the podcast (or the ones typed for a new one), the current one, and "None". */
	private fillPrograms(): void {
		const dropdown = this.programDropdown;
		if (!dropdown) return;
		const programs = this.podcast?.programs ?? this.newPodcast?.programs ?? [];
		const options = [...programs];
		if (this.program && !options.includes(this.program)) options.push(this.program);
		dropdown.selectEl.empty();
		for (const program of options) dropdown.addOption(program, program);
		dropdown.addOption('', t('form.program.none'));
		dropdown.setValue(this.program);
		this.recheck();
	}

	private renderCover(form: HTMLElement): void {
		this.coverRow = infoRow(form, { name: t('form.cover.name'), desc: t(this.episodeImage ? 'form.cover.desc' : 'form.cover.descNone') });
		this.previewEl = this.coverRow.controlEl.createDiv({ cls: CLS.preview });
		toggleRow(form, {
			name: t('form.cover.usePodcast'),
			desc: t('form.cover.usePodcastDesc'),
			value: this.usePodcastCover,
			onChange: (value) => {
				this.usePodcastCover = value;
				this.updateCover();
			},
		});
		this.coverUrlRow = this.fields.add(form, 'cover', { name: t('form.coverUrl.name') }, [checks.url], () => this.updateCover()).setting;
		const desc = t(this.newPodcast ? 'form.coverFile.descNew' : 'form.coverFile.desc');
		this.coverFileRow = coverFileRow(form, this.download, desc, (download) => {
			this.download = download;
			rememberDownload(this.host.context, download);
		}).setting;
		this.updateCover();
	}

	/** Something to download: the episode art in use, or the cover of the podcast being created. */
	private hasCoverToSave(): boolean {
		const episode = !this.usePodcastCover && this.values.cover.trim() !== '';
		return episode || (this.newPodcast !== null && this.podcastCover.trim() !== '');
	}

	private updateCover(): void {
		this.coverUrlRow?.settingEl.toggle(!this.usePodcastCover);
		this.coverFileRow?.settingEl.toggle(this.hasCoverToSave());
		const el = this.previewEl;
		if (!el) return;
		el.empty();
		const { app } = this.host.context;
		const value = this.usePodcastCover ? this.podcastCover : this.values.cover;
		renderCover(el, coverSource(app, value, this.podcast?.path ?? ''));
	}

	private checkName(value: string): string | null {
		if (BAD_NAME.test(value)) return t('check.nameChars');
		return this.isTaken(value) ? t('check.nameTaken') : null;
	}

	private podcastTitle(): string {
		return this.podcast?.title ?? this.newPodcast?.name ?? '';
	}

	private number(): number | null {
		const value = this.values.number.trim();
		return /^\d+$/.test(value) && Number(value) >= 1 ? Number(value) : null;
	}

	private computedName(notes: readonly EpisodeNote[] = this.notes, title = this.podcastTitle()): string {
		const date = (value: string): string | null => (/^\d{4}-\d{2}-\d{2}$/.test(value.trim()) ? value.trim() : null);
		return episodeNoteName(
			{
				prefix: episodePrefix(this.program, title || 'podcast', notes),
				number: this.number(),
				published: date(this.values.published),
				listened: date(this.values.listened),
				title: this.values.title,
			},
			this.isTaken,
		);
	}

	/** Title, program, number, dates or link changed: the name follows (until edited) and the duplicate is looked up. */
	private identityChanged(): void {
		if (!this.active) return;
		if (!this.nameEdited) this.fields.fill('name', this.computedName());
		this.showDuplicate(this.findDuplicate(this.notes));
	}

	private findDuplicate(notes: readonly EpisodeNote[]): EpisodeNote | null {
		if (notes.length === 0) return null;
		const published = this.values.published.trim() || null;
		return findEpisodeNote({ program: this.program, number: this.number(), published, title: this.values.title.trim(), link: this.values.link.trim() }, notes);
	}

	private showDuplicate(note: EpisodeNote | null): void {
		this.duplicate = note;
		const el = this.duplicateEl;
		if (el) {
			el.empty();
			el.toggle(note !== null);
			if (note) el.createSpan({ text: t('form.duplicate', { name: note.basename }) });
		}
		this.updateButton();
	}

	private updateButton(): void {
		const button = this.submitButton;
		if (!button) return;
		if (this.duplicate) {
			button.setButtonText(t('form.openExisting')).setDisabled(false);
			return;
		}
		button.setButtonText(t(this.saving ? 'form.saving' : 'form.create')).setDisabled(this.saving);
	}

	private draft(podcast: Pick<Podcast, 'path' | 'folder' | 'title'>, name: string, topics: string[]): EpisodeDraft {
		const value = (key: keyof FormValues): string => this.values[key].trim();
		return {
			podcast,
			name,
			title: value('title'),
			program: this.program,
			number: this.number(),
			published: value('published') || null,
			listened: value('listened') || null,
			guests: splitList(this.values.guests),
			topics,
			areas: splitList(this.values.areas),
			sourceUrl: value('link'),
			cover: this.usePodcastCover ? '' : value('cover'),
			downloadCover: this.download,
			...(this.extras?.values() ?? { chapters: [], description: '' }),
		};
	}

	private async submit(): Promise<void> {
		if (this.saving) return;
		if (this.duplicate) {
			this.host.openNote(this.duplicate.path);
			return;
		}
		const podcastOk = this.newPodcast ? this.newPodcast.validate() : true;
		if (!this.fields.validate() || !podcastOk) return;
		const { app, settings, feeds } = this.host.context;
		this.saving = true;
		this.updateButton();
		try {
			let podcast = this.podcast;
			let notes = this.notes;
			let topics = splitList(this.values.topics);
			if (!podcast && this.newPodcast) {
				const draft = this.newPodcast.draft();
				const result = await createPodcastNote(app, settings, draft, { downloadCover: this.download });
				podcast = result.podcast;
				if (draft.feedUrl) await feeds.persist(draft.feedUrl);
				if (topics.length === 0) topics = draft.topics;
				if (result.status === 'existing') {
					// The podcast was already there: its notes decide the duplicate and the name.
					notes = readEpisodes(app, [podcast]).get(podcast.path) ?? [];
					const duplicate = this.findDuplicate(notes);
					if (duplicate) {
						if (this.active) this.showDuplicate(duplicate);
						return;
					}
					if (!this.nameEdited) this.fields.fill('name', this.computedName(notes, podcast.title));
				}
			}
			if (!podcast) return;
			const name = this.values.name.trim();
			const file = await createEpisodeNote(app, settings, this.draft(podcast, name, topics));
			if (this.episodeImage) settings.covers = { ...settings.covers, [podcast.path]: this.usePodcastCover ? 'podcast' : 'episode' };
			if (this.extras?.offered) settings.extras = { ...settings.extras, [podcast.path]: this.extras.remembered };
			this.host.context.settingsChanged();
			new Notice(t('notice.created', { name: file.basename }));
			this.host.close();
			if (settings.openAfterCreate) await openAtLine(app, file, lineAfter(await app.vault.cachedRead(file), SUMMARY_HEADING));
		} catch (error) {
			reportFailure('notice.createFailed', error);
		} finally {
			this.saving = false;
			if (this.active) this.updateButton();
		}
	}
}
