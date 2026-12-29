/**
 * Settings/preferences.
 * For now used for custom prompts.
 */
export class RevisionCopySettings {
	constructor() {
		this.i18n = {};
	}

	init(i18n) {
		this.i18n = i18n;
		this.initPromptPreference();
		this.initPromptSettings();
	}

	/** Initialize prompt preference and cross-tab synchronization. */
	initPromptPreference() {
		this.promptStorageKey = 'userjs.revcopytools.withPrompt';
		this.withPrompt = mw.storage.get(this.promptStorageKey) === '1';

		window.addEventListener('storage', (event) => {
			if (event.key === this.promptStorageKey || event.key === null) {
				this.withPrompt = mw.storage.get(this.promptStorageKey) === '1';
				this.syncPromptCheckboxes();
			}
		});
	}

	/** Update and persist prompt preference. */
	setWithPrompt(value) {
		this.withPrompt = Boolean(value);
		mw.storage.set(this.promptStorageKey, this.withPrompt ? '1' : '0');
		this.syncPromptCheckboxes();
	}

	/** Synchronize checkboxes within the current page. */
	syncPromptCheckboxes() {
		document.querySelectorAll('.diff-tools .with-prompt').forEach(input => {
			input.checked = this.withPrompt;
		});
	}

	/** Create prompt checkbox and settings button. */
	createPromptControls() {
		const container = document.createElement('span');
		container.className = 'prompt-controls';

		const label = document.createElement('label');
		const checkbox = document.createElement('input');
		checkbox.type = 'checkbox';
		checkbox.className = 'with-prompt';
		checkbox.checked = this.withPrompt;
		checkbox.addEventListener('change', () => {
			this.setWithPrompt(checkbox.checked);
		});
		label.append(checkbox, this.i18n.withPrompt);

		const settings = document.createElement('button');
		settings.type = 'button';
		settings.textContent = '⚙';
		settings.title = this.i18n.promptSettings;
		settings.setAttribute('aria-label', settings.title);
		settings.addEventListener('click', () => this.openPromptSettings());

		container.append(label, settings);
		return container;
	}

	/** Load custom prompts, preserving translated defaults. */
	initPromptSettings() {
		this.promptSettingsKey = 'userjs.revcopytools.prompts';
		this.defaultPrompts = {
			diff: this.i18n.genAiPromptDiff,
			revision: this.i18n.genAiPromptRevision,
		};
		this.loadPromptSettings();

		window.addEventListener('storage', (event) => {
			if (event.key === this.promptSettingsKey || event.key === null) {
				this.loadPromptSettings();
			}
		});
	}

	/** Apply stored prompts. */
	loadPromptSettings() {
		const prompts = mw.storage.getObject(this.promptSettingsKey);
		this.i18n.genAiPromptDiff = (prompts && prompts.diff) || this.defaultPrompts.diff;
		this.i18n.genAiPromptRevision = (prompts && prompts.revision) || this.defaultPrompts.revision;
	}

	/** Open prompt settings dialog. */
	openPromptSettings() {
		const dialog = document.createElement('dialog');
		dialog.className = 'revcopytools-settings';

		const form = document.createElement('form');
		form.method = 'dialog';

		const createField = (title, value) => {
			const label = document.createElement('label');
			const textarea = document.createElement('textarea');
			textarea.rows = 5;
			textarea.value = value;
			label.append(title, textarea);
			form.append(label);
			return textarea;
		};

		const diff = createField(
			this.i18n.promptDiff,
			this.i18n.genAiPromptDiff
		);
		const revision = createField(
			this.i18n.promptRevision,
			this.i18n.genAiPromptRevision
		);

		const toolbar = document.createElement('div');
		toolbar.className = 'rct-toolbar';
		form.append(toolbar);
		const createButton = (key, value, type = 'submit') => {
			const button = document.createElement('button');
			button.type = type;
			button.textContent = this.i18n[key];
			button.className = key;
			button.value = value;
			toolbar.append(button);
			return button;
		};

		createButton('save', 'save');
		createButton('cancel', 'cancel');

		const reset = createButton('reset', '', 'button');
		reset.addEventListener('click', () => {
			diff.value = this.defaultPrompts.diff;
			revision.value = this.defaultPrompts.revision;
		});

		dialog.addEventListener('close', () => {
			if (dialog.returnValue === 'save') {
				const prompts = {
					diff: diff.value,
					revision: revision.value,
				};
				mw.storage.setObject(this.promptSettingsKey, prompts);
				this.i18n.genAiPromptDiff = prompts.diff;
				this.i18n.genAiPromptRevision = prompts.revision;
			}
			dialog.remove();
		});

		dialog.append(form);
		document.body.append(dialog);
		dialog.showModal();
	}
}
