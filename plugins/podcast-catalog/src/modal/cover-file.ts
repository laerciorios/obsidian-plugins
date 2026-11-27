import type { DropdownComponent } from 'obsidian';
import { t } from '../i18n';
import { dropdownRow } from '../ui/form';
import type { Row } from '../ui/form';

/** "Keep the link" or "Download to attachments": how a cover is written to the new notes. */
export function coverFileRow(parent: HTMLElement, download: boolean, desc: string, onChange: (download: boolean) => void): Row<DropdownComponent> {
	return dropdownRow(parent, {
		name: t('form.coverFile.name'),
		desc,
		options: [
			['url', t('form.coverFile.url')],
			['download', t('form.coverFile.download')],
		],
		value: download ? 'download' : 'url',
		onChange: (value) => onChange(value === 'download'),
	});
}
