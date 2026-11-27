import { requestUrl } from 'obsidian';
import { mediaType } from './image';

export interface Downloaded {
	data: ArrayBuffer;
	/** As the server sent it ("" when missing). */
	contentType: string;
	/** Where it came from: its extension is the last hint of the format. */
	url?: string;
}

/** A download that did not give an image: blocked URL, network or HTTP error, or another kind of file. */
export class CoverDownloadError extends Error {
	constructor(
		readonly url: string,
		readonly reason: 'url' | 'network' | 'status' | 'type',
		readonly cause?: unknown,
	) {
		super(`Cover download failed (${reason}): ${url}`);
		this.name = 'CoverDownloadError';
	}
}

/** True for http and https URLs, the only ones a cover is downloaded from. */
export function isWebUrl(value: string): boolean {
	try {
		const { protocol } = new URL(value.trim());
		return protocol === 'https:' || protocol === 'http:';
	} catch {
		return false;
	}
}

function header(headers: Record<string, string>, name: string): string {
	const found = Object.keys(headers).find((key) => key.toLowerCase() === name);
	return found ? (headers[found] ?? '') : '';
}

/** Accept an image type, or none at all (decoding decides); refuse pages and other files. */
export function isImageResponse(contentType: string): boolean {
	const type = mediaType(contentType);
	return type === '' || type.startsWith('image/') || type === 'application/octet-stream';
}

/**
 * GET the image. Only http(s); Obsidian's requestUrl follows redirects and has
 * no CORS limits. Throws CoverDownloadError.
 */
export async function downloadImage(url: string): Promise<Downloaded> {
	if (!isWebUrl(url)) throw new CoverDownloadError(url, 'url');
	let response;
	try {
		response = await requestUrl({ url: url.trim(), method: 'GET', throw: false });
	} catch (error) {
		throw new CoverDownloadError(url, 'network', error);
	}
	if (response.status >= 400) throw new CoverDownloadError(url, 'status');
	const contentType = header(response.headers, 'content-type');
	if (!isImageResponse(contentType) || response.arrayBuffer.byteLength === 0) throw new CoverDownloadError(url, 'type');
	return { data: response.arrayBuffer, contentType, url };
}

/** Size the server announces for the URL (a HEAD request), or null when it does not say or fails. */
export async function announcedSize(url: string): Promise<number | null> {
	if (!isWebUrl(url)) return null;
	try {
		const response = await requestUrl({ url: url.trim(), method: 'HEAD', throw: false });
		if (response.status >= 400) return null;
		const size = Number(header(response.headers, 'content-length'));
		return Number.isFinite(size) && size > 0 ? size : null;
	} catch {
		return null;
	}
}
