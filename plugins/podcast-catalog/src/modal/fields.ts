import type { Setting, TextComponent } from 'obsidian';
import { isIsoDate } from '../episodes/dates';
import { t } from '../i18n';
import { textRow } from '../ui/form';
import type { TextRowSpec } from '../ui/form';

/** A check returns the message to show, or null when the value is fine. Values come trimmed. */
export type Check = (value: string) => string | null;

export const checks = {
	required: (value: string): string | null => (value ? null : t('check.required')),
	number: (value: string): string | null => (!value || /^\d+$/.test(value) ? null : t('check.number')),
	date: (value: string): string | null => (!value || isIsoDate(value) ? null : t('check.date')),
	url: (value: string): string | null => {
		if (!value) return null;
		try {
			const url = new URL(value);
			return url.protocol === 'https:' || url.protocol === 'http:' ? null : t('check.url');
		} catch {
			return t('check.url');
		}
	},
	httpsUrl: (value: string): string | null => {
		if (!value) return null;
		try {
			return new URL(value).protocol === 'https:' ? null : t('check.https');
		} catch {
			return t('check.url');
		}
	},
};

export interface Field {
	setting: Setting;
	control: TextComponent;
}

/**
 * Text rows bound to a record of values. Messages appear on blur and on
 * submit, and disappear as soon as the value is fixed. Hidden rows pass.
 */
export class FieldSet<K extends string> {
	private readonly fields = new Map<K, Field & { checks: Check[] }>();
	private readonly invalid = new Set<K>();

	constructor(private readonly values: Record<K, string>) {}

	/** @param onInput Called when the user edits the value (not when code fills it). */
	add(el: HTMLElement, key: K, spec: Omit<TextRowSpec, 'value' | 'onChange'>, fieldChecks: Check[] = [], onInput?: () => void): Field {
		const { setting, control } = textRow(el, {
			...spec,
			value: this.values[key],
			onChange: (value) => {
				this.values[key] = value;
				if (this.invalid.has(key)) this.check(key);
				onInput?.();
			},
		});
		control.inputEl.addEventListener('change', () => this.check(key));
		this.fields.set(key, { setting, control, checks: fieldChecks });
		return { setting, control };
	}

	get(key: K): Field | undefined {
		return this.fields.get(key);
	}

	focus(key: K): void {
		this.fields.get(key)?.control.inputEl.focus();
	}

	/** A value set by the form itself (a computed name). */
	fill(key: K, value: string): void {
		this.values[key] = value;
		this.fields.get(key)?.control.setValue(value);
		if (this.invalid.has(key)) this.check(key);
	}

	/** Shows or clears the message of one field. */
	check(key: K): boolean {
		const field = this.fields.get(key);
		if (!field) return true;
		const shown = field.setting.settingEl.isShown();
		// A number or date input reads "" while its text cannot be parsed.
		const value = field.control.inputEl.validity.badInput ? '?' : this.values[key].trim();
		let message: string | null = null;
		if (shown) {
			for (const check of field.checks) {
				message = check(value);
				if (message) break;
			}
		}
		field.setting.setErrorMessage(message);
		if (message) this.invalid.add(key);
		else this.invalid.delete(key);
		return message === null;
	}

	/** Checks every field and focuses the first invalid one. */
	validate(): boolean {
		let first: Field | null = null;
		for (const [key, field] of this.fields) {
			if (!this.check(key) && !first) first = field;
		}
		first?.control.inputEl.focus();
		return first === null;
	}
}
