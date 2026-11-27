import { TFile, TFolder } from 'obsidian';
import type { App } from 'obsidian';

export interface FakeApp {
	app: App;
	/** Every path in the vault (not the hidden ones), sorted. */
	paths: () => string[];
	/** Paths moved to hidden folders (`.trash/...`), sorted. */
	hidden: () => string[];
	file: (path: string) => TFile;
	/** Set a note's frontmatter; frontmatter `[[links]]` and body links are resolved by name. */
	setNote: (path: string, frontmatter: Record<string, unknown>, bodyLinks?: string[]) => void;
	frontmatter: (path: string) => Record<string, unknown>;
}

function makeFile(path: string): TFile {
	const name = path.slice(path.lastIndexOf('/') + 1);
	const dot = name.lastIndexOf('.');
	return Object.assign(new TFile(), {
		path,
		name,
		basename: dot > 0 ? name.slice(0, dot) : name,
		extension: dot > 0 ? name.slice(dot + 1) : '',
	});
}

/** Just what the covers package reads and writes: files by path, folders, frontmatter, links by name, the adapter. */
export function fakeApp(initial: string[], contents: Record<string, number[]> = {}): FakeApp {
	const files = new Map<string, TFile>();
	const data = new Map<TFile, ArrayBuffer>();
	const folders = new Set<string>();
	const hiddenPaths = new Set<string>();
	const frontmatter = new Map<string, Record<string, unknown>>();
	const bodyLinks = new Map<string, string[]>();

	const addFolders = (path: string): void => {
		const parts = path.split('/').slice(0, -1);
		for (let index = 1; index <= parts.length; index++) folders.add(parts.slice(0, index).join('/'));
	};
	const add = (path: string, bytes: ArrayBuffer = new ArrayBuffer(0)): TFile => {
		const file = Object.assign(makeFile(path), { stat: { size: bytes.byteLength, ctime: 0, mtime: 0 } });
		files.set(path, file);
		data.set(file, bytes);
		addFolders(path);
		return file;
	};
	for (const path of initial) add(path, new Uint8Array(contents[path] ?? []).buffer);

	const byName = (link: string): TFile | null => {
		const name = link.toLowerCase();
		for (const file of files.values()) if (file.name.toLowerCase() === name || file.path.toLowerCase() === name) return file;
		return null;
	};
	const linkText = (value: unknown): string | null => {
		const match = typeof value === 'string' ? /^\[\[([^\]|]+)/.exec(value) : null;
		return match?.[1] ?? null;
	};
	const frontmatterLinks = (path: string) =>
		Object.entries(frontmatter.get(path) ?? {}).flatMap(([key, value]) => {
			const link = linkText(value);
			return link ? [{ key, link, original: String(value), displayText: link }] : [];
		});
	const resolvedLinks = (): Record<string, Record<string, number>> => {
		const result: Record<string, Record<string, number>> = {};
		for (const path of new Set([...frontmatter.keys(), ...bodyLinks.keys()])) {
			const targets: Record<string, number> = {};
			const links = [...frontmatterLinks(path).map((item) => item.link), ...(bodyLinks.get(path) ?? [])];
			for (const link of links) {
				const target = byName(link);
				if (target) targets[target.path] = (targets[target.path] ?? 0) + 1;
			}
			result[path] = targets;
		}
		return result;
	};

	const rename = (file: TFile, to: string): void => {
		files.delete(file.path);
		const moved = makeFile(to);
		Object.assign(file, { path: moved.path, name: moved.name, basename: moved.basename, extension: moved.extension });
		files.set(to, file);
		addFolders(to);
	};

	const app = {
		vault: {
			getFiles: () => [...files.values()],
			getFileByPath: (path: string) => files.get(path) ?? null,
			getFolderByPath: (path: string) => (folders.has(path) ? Object.assign(new TFolder(), { path }) : null),
			createFolder: async (path: string) => {
				folders.add(path);
			},
			createBinary: async (path: string, bytes: ArrayBuffer) => {
				if (files.has(path)) throw new Error(`exists: ${path}`);
				return add(path, bytes);
			},
			readBinary: async (file: TFile) => data.get(file) ?? new ArrayBuffer(0),
			rename: async (file: TFile, to: string) => {
				if (files.has(to)) throw new Error(`exists: ${to}`);
				rename(file, to);
			},
			adapter: {
				exists: async (path: string) => files.has(path) || folders.has(path) || hiddenPaths.has(path),
				mkdir: async (path: string) => {
					folders.add(path);
				},
				rename: async (from: string, to: string) => {
					files.delete(from);
					hiddenPaths.add(to);
				},
			},
		},
		metadataCache: {
			get resolvedLinks() {
				return resolvedLinks();
			},
			getFileCache: (file: TFile) => ({
				frontmatter: frontmatter.get(file.path),
				frontmatterLinks: frontmatterLinks(file.path),
				links: (bodyLinks.get(file.path) ?? []).map((link) => ({ link, original: `[[${link}]]` })),
			}),
			getFirstLinkpathDest: (link: string) => byName(link),
		},
		fileManager: {
			trashFile: async (file: TFile) => {
				files.delete(file.path);
			},
		},
	};

	return {
		app: app as unknown as App,
		paths: () => [...files.keys()].sort(),
		hidden: () => [...hiddenPaths].sort(),
		file: (path) => {
			const found = files.get(path);
			if (!found) throw new Error(`no file at ${path}`);
			return found;
		},
		setNote: (path, values, links = []) => {
			if (!files.has(path)) add(path);
			frontmatter.set(path, { ...values });
			bodyLinks.set(path, links);
		},
		frontmatter: (path) => frontmatter.get(path) ?? {},
	};
}
