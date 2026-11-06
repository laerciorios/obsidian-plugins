import type { EpisodeValues, FeedItem, Podcast } from '../types';
import { localDate } from './dates';
import { cleanTitle, detectProgram, titleNumber } from './title';

/** The names a title may carry for a podcast: its title and aliases. */
export function podcastNames(podcast: Pick<Podcast, 'title' | 'aliases'>): string[] {
	return [podcast.title, ...podcast.aliases];
}

/**
 * The values of a feed item for one podcast: program (one of `programs`),
 * number (`itunes:episode`, else the title's), clean title and local date.
 */
export function episodeValues(item: FeedItem, podcast: Pick<Podcast, 'title' | 'aliases' | 'programs'>): EpisodeValues {
	const names = podcastNames(podcast);
	const program = detectProgram(item.title, podcast.programs);
	const number = item.number ?? titleNumber(item.title, [...podcast.programs, ...names]);
	return {
		key: item.key,
		title: cleanTitle(item.title, { names, program, programs: podcast.programs, number }),
		original: item.title,
		program,
		number,
		published: item.date === null ? null : localDate(item.date),
		date: item.date,
		link: item.link,
		image: item.image,
		duration: item.duration,
		description: item.description,
	};
}
