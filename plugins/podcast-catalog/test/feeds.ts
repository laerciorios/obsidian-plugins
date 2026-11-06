import { DOMParser } from '@xmldom/xmldom';
import type { XmlParser } from '../src/feeds/xml';

/** xmldom stands in for the browser's DOMParser (DOM Level 2 is all the parser uses). */
export const parseXml: XmlParser = (text) => new DOMParser({ onError: () => undefined }).parseFromString(text, 'application/xml') as unknown as Document;

export interface FakeItem {
	title: string;
	/** HTML of `content:encoded`; without it, a short `description`. */
	content?: string;
	guid?: string;
	link?: string;
	pubDate?: string;
	episode?: string;
	image?: string;
	duration?: string;
}

function escape(text: string): string {
	return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** An invented RSS feed with the itunes namespace. */
export function rss(items: FakeItem[], channel: { title?: string; link?: string; image?: string; extra?: string } = {}): string {
	const body = items
		.map((item) => {
			const parts = [`<title><![CDATA[${item.title}]]></title>`];
			if (item.guid) parts.push(`<guid isPermaLink="false">${escape(item.guid)}</guid>`);
			if (item.link) parts.push(`<link>${escape(item.link)}</link>`);
			if (item.pubDate) parts.push(`<pubDate>${item.pubDate}</pubDate>`);
			if (item.episode) parts.push(`<itunes:episode>${item.episode}</itunes:episode>`);
			if (item.image) parts.push(`<itunes:image href="${escape(item.image)}"/>`);
			if (item.duration) parts.push(`<itunes:duration>${item.duration}</itunes:duration>`);
			parts.push('<description><![CDATA[<p>Descrição <strong>curta</strong> do episódio.</p>]]></description>');
			if (item.content) parts.push(`<content:encoded><![CDATA[${item.content}]]></content:encoded>`);
			return `<item>${parts.join('')}</item>`;
		})
		.join('\n');
	return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${escape(channel.title ?? 'Rádio Pixel - Jogos e Conversa')}</title>
<link>${escape(channel.link ?? 'https://radiopixel.example')}</link>
<itunes:image href="${escape(channel.image ?? 'https://radiopixel.example/capa.png')}"/>
${channel.extra ?? ''}
${body}
</channel>
</rss>`;
}
