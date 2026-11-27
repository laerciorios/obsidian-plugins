import { DEFAULT_COVERS_SUBFOLDER, cleanFolder, hasHiddenPart } from '@obsidian-plugins/covers';
import { normalizePath } from 'obsidian';
import {
	DEFAULT_CACHE_MINUTES,
	DEFAULT_EPISODE_TEMPLATE,
	DEFAULT_FOLDER,
	DEFAULT_PODCAST_TEMPLATE,
	DEFAULT_WINDOW_DAYS,
	MAX_CACHE_MINUTES,
	MAX_WINDOW_DAYS,
} from '../constants';
import type { CoverChoice, ExtrasChoice, PodcastCatalogSettings } from '../types';

/** Starting point written on first use: conventions only (folder and template names), never note names. */
export function defaultSettings(): PodcastCatalogSettings {
	return {
		version: 1,
		folder: DEFAULT_FOLDER,
		episodeTemplate: DEFAULT_EPISODE_TEMPLATE,
		podcastTemplate: DEFAULT_PODCAST_TEMPLATE,
		windowDays: DEFAULT_WINDOW_DAYS,
		cacheMinutes: DEFAULT_CACHE_MINUTES,
		openAfterCreate: true,
		dismissed: {},
		covers: {},
		downloadCovers: false,
		coversFolder: DEFAULT_COVERS_SUBFOLDER,
		extras: {},
	};
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function text(value: unknown, fallback: string): string {
	return typeof value === 'string' ? value.trim() : fallback;
}

export function flag(value: unknown, fallback: boolean): boolean {
	return typeof value === 'boolean' ? value : fallback;
}

/** An integer in [min, max]; numeric text is accepted (the number control may hand one over). */
export function integer(value: unknown, fallback: number, min: number, max: number): number {
	const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
	if (typeof number !== 'number' || !Number.isFinite(number)) return fallback;
	return Math.min(max, Math.max(min, Math.round(number)));
}

/** The podcasts folder: empty means the default (what the placeholder shows), never the vault root. */
export function podcastsFolder(value: unknown, fallback: string): string {
	const path = text(value, fallback);
	return path ? normalizePath(path) : DEFAULT_FOLDER;
}

/** A template setting: a name in the Templates folder or a vault path; empty means the default. */
export function templateSetting(value: unknown, fallback: string, defaultName: string): string {
	return text(value, fallback) || defaultName;
}

/** Subfolder of the attachments folder: "/Covers/" → "Covers"; "" is the attachments folder itself. Hidden folders keep the fallback. */
export function subfolder(value: unknown, fallback: string): string {
	if (typeof value !== 'string' || hasHiddenPart(value)) return fallback;
	return cleanFolder(value);
}

export function windowDays(value: unknown, fallback: number): number {
	return integer(value, fallback, 1, MAX_WINDOW_DAYS);
}

export function cacheMinutes(value: unknown, fallback: number): number {
	return integer(value, fallback, 0, MAX_CACHE_MINUTES);
}

function dismissedFrom(value: unknown): Record<string, number> {
	if (!isRecord(value)) return {};
	return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, number] => typeof entry[1] === 'number' && Number.isFinite(entry[1])));
}

function coversFrom(value: unknown): Record<string, CoverChoice> {
	if (!isRecord(value)) return {};
	return Object.fromEntries(
		Object.entries(value).filter((entry): entry is [string, CoverChoice] => entry[1] === 'episode' || entry[1] === 'podcast'),
	);
}

function extrasFrom(value: unknown): Record<string, ExtrasChoice> {
	if (!isRecord(value)) return {};
	const out: Record<string, ExtrasChoice> = {};
	for (const [path, choice] of Object.entries(value)) {
		if (isRecord(choice)) out[path] = { description: choice.description !== false, chapters: choice.chapters !== false };
	}
	return out;
}

/** Accept anything `loadData()` returns: invalid or missing fields get their defaults. */
export function normalizeSettings(raw: unknown): PodcastCatalogSettings {
	const defaults = defaultSettings();
	if (!isRecord(raw)) return defaults;
	return {
		version: 1,
		folder: podcastsFolder(raw.folder, defaults.folder),
		episodeTemplate: templateSetting(raw.episodeTemplate, defaults.episodeTemplate, DEFAULT_EPISODE_TEMPLATE),
		podcastTemplate: templateSetting(raw.podcastTemplate, defaults.podcastTemplate, DEFAULT_PODCAST_TEMPLATE),
		windowDays: windowDays(raw.windowDays, defaults.windowDays),
		cacheMinutes: cacheMinutes(raw.cacheMinutes, defaults.cacheMinutes),
		openAfterCreate: flag(raw.openAfterCreate, defaults.openAfterCreate),
		dismissed: dismissedFrom(raw.dismissed),
		covers: coversFrom(raw.covers),
		downloadCovers: flag(raw.downloadCovers, defaults.downloadCovers),
		coversFolder: subfolder(raw.coversFolder, defaults.coversFolder),
		extras: extrasFrom(raw.extras),
	};
}
