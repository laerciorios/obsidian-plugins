export { CoverDownloadError, announcedSize, downloadImage, isImageResponse, isWebUrl } from './download';
export type { Downloaded } from './download';
export {
	DEFAULT_COVERS_SUBFOLDER,
	attachmentFolderSetting,
	cleanFolder,
	coversFolder,
	ensureFolder,
	hasHiddenPart,
	joinPath,
	parentPath,
	resolveAttachmentFolder,
} from './folders';
export { JPEG_QUALITY, MAX_SIDE, fitImage, fitWithin, hasTransparency, imageExtension, mediaType, sniffExtension } from './image';
export type { CoverImage, Size } from './image';
export { coverFileOf, coverLinkText, coverValues, isImageFile, isUsedElsewhere, resolveCoverValue } from './links';
export {
	COVER_SUFFIX,
	IMAGE_EXTENSIONS,
	basenameOf,
	coverName,
	isCoverFile,
	isCoverNameFor,
	isCoverNameOf,
	noteSlug,
	parentName,
	seriesSlug,
	slugify,
	uniqueName,
} from './names';
export type { Taken } from './names';
export { coverLink, findCover, identicalCover, placeCover, provideCover, saveCover, storeCover, swapCover } from './store';
export type { CoverTarget, PlacedCover, SwapOptions } from './store';
export { TRASH_FOLDER, moveToTrash } from './trash';
