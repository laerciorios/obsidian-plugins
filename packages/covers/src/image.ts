/**
 * Cover size rule: an image within MAX_SIDE pixels on its longest side keeps
 * the original file untouched, whatever its format. A larger one is resized
 * to JPG at JPEG_QUALITY, or PNG when it has transparency. Done with a
 * canvas, which the desktop and mobile apps both have: no external tool.
 */

export const MAX_SIDE = 1200;
export const JPEG_QUALITY = 0.9;

export interface CoverImage {
	data: ArrayBuffer;
	/** Lowercase, without the dot: "jpg", "png", "webp"… */
	extension: string;
}

export interface Size {
	width: number;
	height: number;
}

/** The size that fits `max` on the longest side, keeping the proportions. Smaller images keep their size. */
export function fitWithin(width: number, height: number, max = MAX_SIDE): Size {
	const longest = Math.max(width, height);
	if (longest <= max) return { width, height };
	const scale = max / longest;
	return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Whether any pixel of RGBA data is not fully opaque. */
export function hasTransparency(rgba: ArrayLike<number>): boolean {
	for (let index = 3; index < rgba.length; index += 4) {
		if ((rgba[index] ?? 255) < 255) return true;
	}
	return false;
}

/** "image/JPEG; charset=x" → "image/jpeg". */
export function mediaType(contentType: string): string {
	return (contentType.split(';')[0] ?? '').trim().toLowerCase();
}

const TYPE_EXTENSIONS: ReadonlyMap<string, string> = new Map([
	['image/jpeg', 'jpg'],
	['image/jpg', 'jpg'],
	['image/pjpeg', 'jpg'],
	['image/png', 'png'],
	['image/webp', 'webp'],
	['image/gif', 'gif'],
	['image/avif', 'avif'],
	['image/bmp', 'bmp'],
	['image/svg+xml', 'svg'],
]);
const URL_EXTENSIONS: ReadonlyMap<string, string> = new Map([
	['jpg', 'jpg'],
	['jpeg', 'jpg'],
	['png', 'png'],
	['webp', 'webp'],
	['gif', 'gif'],
	['avif', 'avif'],
	['bmp', 'bmp'],
	['svg', 'svg'],
]);

function startsWith(bytes: Uint8Array, signature: readonly number[], offset = 0): boolean {
	return signature.every((byte, index) => bytes[offset + index] === byte);
}

function ascii(bytes: Uint8Array, from: number, to: number): string {
	return String.fromCharCode(...bytes.subarray(from, to));
}

/** The format the bytes are in, from their signature; null when unknown. */
export function sniffExtension(data: ArrayBuffer): string | null {
	const bytes = new Uint8Array(data, 0, Math.min(data.byteLength, 512));
	if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'jpg';
	if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
	if (ascii(bytes, 0, 4) === 'GIF8') return 'gif';
	if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WEBP') return 'webp';
	if (ascii(bytes, 4, 8) === 'ftyp' && /^avi[fs]$/.test(ascii(bytes, 8, 12))) return 'avif';
	if (ascii(bytes, 0, 2) === 'BM') return 'bmp';
	if (/^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(new TextDecoder().decode(bytes))) return 'svg';
	return null;
}

/** Extension of an image from its bytes, else its content type, else its URL ("cover.webp?w=500"). */
export function imageExtension(data: ArrayBuffer, contentType: string, url = ''): string | null {
	const sniffed = sniffExtension(data);
	if (sniffed) return sniffed;
	const byType = TYPE_EXTENSIONS.get(mediaType(contentType));
	if (byType) return byType;
	try {
		const match = /\.([a-z0-9]+)$/i.exec(new URL(url).pathname);
		return URL_EXTENSIONS.get(match?.[1]?.toLowerCase() ?? '') ?? null;
	} catch {
		return null;
	}
}

type Decoded = { source: CanvasImageSource; width: number; height: number; close: () => void };

async function decodeWithElement(blob: Blob): Promise<Decoded> {
	const url = URL.createObjectURL(blob);
	try {
		const image = new Image();
		image.decoding = 'async';
		image.src = url;
		await image.decode();
		return { source: image, width: image.naturalWidth, height: image.naturalHeight, close: () => undefined };
	} finally {
		URL.revokeObjectURL(url);
	}
}

/** createImageBitmap when it can read the format; an <img> otherwise (older mobile WebViews). */
async function decode(blob: Blob): Promise<Decoded> {
	try {
		const bitmap = await createImageBitmap(blob);
		return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
	} catch {
		return decodeWithElement(blob);
	}
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
	return new Promise((resolve, reject) => {
		canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error(`The canvas could not encode ${type}`))), type, quality);
	});
}

const BLOB_TYPES: Readonly<Record<string, string>> = {
	jpg: 'image/jpeg',
	png: 'image/png',
	webp: 'image/webp',
	gif: 'image/gif',
	avif: 'image/avif',
	bmp: 'image/bmp',
};

/**
 * Apply the size rule to downloaded bytes. Within MAX_SIDE (or a vector SVG):
 * the original bytes, with the extension of their format. Larger: resized to
 * JPG (PNG when transparent). Throws when the bytes are not an image the app can read.
 */
export async function fitImage(data: ArrayBuffer, contentType: string, url = ''): Promise<CoverImage> {
	const extension = imageExtension(data, contentType, url);
	if (extension === 'svg') return { data, extension };
	const type = extension ? (BLOB_TYPES[extension] ?? '') : mediaType(contentType);
	const decoded = await decode(new Blob([data], type ? { type } : {}));
	try {
		if (decoded.width <= 0 || decoded.height <= 0) throw new Error('The image has no size');
		const size = fitWithin(decoded.width, decoded.height);
		const fits = size.width === decoded.width && size.height === decoded.height;
		if (fits && extension) return { data, extension };
		const canvas = createEl('canvas');
		canvas.width = size.width;
		canvas.height = size.height;
		const context = canvas.getContext('2d');
		if (!context) throw new Error('No 2D canvas');
		context.imageSmoothingEnabled = true;
		context.imageSmoothingQuality = 'high';
		context.drawImage(decoded.source, 0, 0, size.width, size.height);
		const transparent = extension !== 'jpg' && hasTransparency(context.getImageData(0, 0, size.width, size.height).data);
		const blob = await toBlob(canvas, transparent ? 'image/png' : 'image/jpeg', JPEG_QUALITY);
		return { data: await blob.arrayBuffer(), extension: transparent ? 'png' : 'jpg' };
	} finally {
		decoded.close();
	}
}
