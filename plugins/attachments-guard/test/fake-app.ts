import { TFile } from 'obsidian';
import type { App } from 'obsidian';
import { defaultSettings } from '../src/settings/settings';
import type { AttachmentsGuardSettings } from '../src/types';
import { Planner } from '../src/vault/planner';
import { Rules } from '../src/vault/rules';

export interface FakeNote {
	frontmatter?: Record<string, unknown>;
	/** Names or paths the note links to (body and properties), resolved by name. */
	links?: string[];
	text?: string;
}

export interface FakeGuard {
	app: App;
	/** `from → to` of every file moved with fileManager.renameFile. */
	moves: string[];
	settings: AttachmentsGuardSettings;
	rules: Rules;
	planner: Planner;
	file: (path: string) => TFile;
}

function makeFile(path: string): TFile {
	const name = path.slice(path.lastIndexOf('/') + 1);
	const dot = name.lastIndexOf('.');
	return Object.assign(new TFile(), {
		path,
		name,
		basename: dot > 0 ? name.slice(0, dot) : name,
		extension: dot > 0 ? name.slice(dot + 1) : '',
		stat: { size: 1000, ctime: 0, mtime: 0 },
	});
}

/** Attachments by path, notes with frontmatter, links and text; links resolve by file name or path. */
export function fakeGuard(attachments: string[], notes: Record<string, FakeNote> = {}, settings: Partial<AttachmentsGuardSettings> = {}): FakeGuard {
	const files = new Map<string, TFile>();
	for (const path of [...attachments, ...Object.keys(notes)]) files.set(path, makeFile(path));
	const byName = (link: string): TFile | null => {
		const wanted = link.toLowerCase();
		for (const file of files.values()) if (file.name.toLowerCase() === wanted || file.path.toLowerCase() === wanted) return file;
		return null;
	};
	const resolvedLinks: Record<string, Record<string, number>> = {};
	for (const [path, note] of Object.entries(notes)) {
		const targets: Record<string, number> = {};
		for (const link of note.links ?? []) {
			const target = byName(link);
			if (target) targets[target.path] = 1;
		}
		resolvedLinks[path] = targets;
	}
	const moves: string[] = [];
	const app = {
		fileManager: {
			renameFile: async (file: TFile, to: string) => {
				moves.push(`${file.path} → ${to}`);
				files.delete(file.path);
				Object.assign(file, makeFile(to));
				files.set(to, file);
			},
		},
		vault: {
			configDir: '.obsidian',
			getFolderByPath: () => ({}),
			getFiles: () => [...files.values()],
			getMarkdownFiles: () => [...files.values()].filter((file) => file.extension === 'md'),
			getFileByPath: (path: string) => files.get(path) ?? null,
			cachedRead: async (file: TFile) => notes[file.path]?.text ?? '',
		},
		metadataCache: {
			resolvedLinks,
			getFileCache: (file: TFile) => {
				const note = notes[file.path];
				if (!note) return null;
				const frontmatterLinks = Object.entries(note.frontmatter ?? {}).flatMap(([key, value]) => {
					const link = typeof value === 'string' ? /^\[\[([^\]|]+)/.exec(value)?.[1] : undefined;
					return link ? [{ key, link, original: String(value), displayText: link }] : [];
				});
				return { frontmatter: note.frontmatter, frontmatterLinks };
			},
			getFirstLinkpathDest: (link: string) => byName(link),
		},
	} as unknown as App;
	const host = { app, settings: { ...defaultSettings(), ...settings } };
	return {
		app,
		moves,
		settings: host.settings,
		rules: new Rules(host),
		planner: new Planner(host),
		file: (path) => {
			const found = files.get(path);
			if (!found) throw new Error(`no file at ${path}`);
			return found;
		},
	};
}
