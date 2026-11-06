import { t } from '../i18n';
import type { FeedErrorCode, FeedFailure } from '../types';

/** An expected failure of a feed read (bad URL, the server, the network, the content). */
export class FeedError extends Error {
	constructor(
		readonly code: FeedErrorCode,
		readonly url: string,
		readonly status?: number,
	) {
		super(`${code}${status ? ` ${status}` : ''}: ${url}`);
	}

	toFailure(at: number): FeedFailure {
		return this.status === undefined ? { code: this.code, at } : { code: this.code, status: this.status, at };
	}
}

/** Why a read failed, in the user's language ("tempo esgotado", "o servidor respondeu 404"). */
export function describeFailure(failure: Pick<FeedFailure, 'code' | 'status'>): string {
	switch (failure.code) {
		case 'insecure':
			return t('error.insecure');
		case 'blocked':
			return t('error.blocked');
		case 'http':
			return t('error.http', { status: failure.status ?? 0 });
		case 'network':
			return t('error.network');
		case 'timeout':
			return t('error.timeout');
		case 'invalid':
			return t('error.invalid');
	}
}

export function describeError(error: unknown): string {
	if (error instanceof FeedError) return describeFailure(error);
	return t('error.unknown');
}
