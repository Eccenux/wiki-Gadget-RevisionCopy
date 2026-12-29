/**
 * Main class.
 */
export class RevisionCopyTools {
	/**
	 * @param {RevisionCopyApi} revapi 
	 * @param {RevisionCopySettings} settings
	 */
	constructor(revapi, settings) {
		this.revapi = revapi;
		this.settings = settings;
		// page ~const
		this.oldId = mw.config.get('wgDiffOldId');
		this.newId = mw.config.get('wgDiffNewId');
		this.curId = mw.config.get('wgCurRevisionId');
		/** Revision text cache. */
		this.revisionCache = new Map();

		let wikiShort = mw.config.get('wgWikiID');

		/**
		 * Default translations.
		 * Use the `userjs.revcopytools.preinit` to set up this and other i18n props.
		 */
		this.i18n = {
			copyDiff: 'Kopiuj diff',
			copyRevision: 'Kopiuj wikikod',
			copied: 'Skopiowano do schowka',

			genAiPromptDiff: wikiShort + ': Oceń diff. Podaj prawdopodobieństwo użycia genSI (tylko dla większych zmian), sprawdź poprawność ISBN oraz poprawność linków w przypisach (czy działają), ogólnie sprawdź poprawność i wiarygodność przypisów.',
			genAiPromptRevision: wikiShort + ': Podaj prawdopodobieństwo użycia genSI, sprawdź poprawność ISBN oraz poprawność linków w przypisach (czy działają), ogólnie sprawdź poprawność i wiarygodność przypisów.',

			withPrompt: 'Z promptem',
			promptSettings: 'Ustawienia promptów',
			promptDiff: 'Dla diffów',
			promptRevision: 'Dla wikikodu',
			reset: 'Przywróć domyślne',
			cancel: 'Anuluj',
			save: 'Zapisz',

			article: 'Artykuł',
			editAuthor: 'Autor edycji',
			editComment: 'Opis zmian',
			unknownAuthor: 'Nieznany lub ukryty',
		};
		this.i18n.genAiPromptRevision = this.i18n.genAiPromptDiff;

		this.i18nOther = {
			en: {
				copyDiff: 'Copy diff',
				copyRevision: 'Copy wikitext',
				copied: 'Copied to clipboard',

				genAiPromptDiff: wikiShort + ': Assess this diff. Check the likelihood of generative AI use (for large changes), verify ISBNs, check whether reference links are working, and assess the accuracy and reliability of references overall.',
				genAiPromptRevision: wikiShort + ': Assess the likelihood of generative AI use, verify ISBNs, check whether reference links are working, and assess the accuracy and reliability of references overall.',

				withPrompt: 'With prompt',
				promptSettings: 'Prompt settings',
				promptDiff: 'Diff prompt',
				promptRevision: 'Wikitext prompt',
				reset: 'Restore defaults',
				cancel: 'Cancel',
				save: 'Save',

				article: 'Article',
				editAuthor: 'Edit author',
				editComment: 'Edit summary',
				unknownAuthor: 'Unknown or hidden',
			},
		};
		const siteLang = mw.config.get('wgContentLanguage');
		this.i18nFallback = {
			...this.i18n,
			...(siteLang === 'pl' ? {} : this.i18nOther.en),
		};
	}

	init() {
		mw.hook('userjs.revcopytools.preinit').fire(this);
		this.initI18n();
		this.settings.init(this.i18n);
		if (!this.initDiff()) {
			this.initCurrentRevision();
		}
		mw.hook('userjs.revcopytools.ready').fire(this);
	}

	/** Prepare translations. */
	initI18n(lang) {
		if (typeof lang != 'string') lang = mw.config.get('wgUserLanguage');
		if (this.i18nOther && (lang in this.i18nOther) && (typeof this.i18nOther[lang] === 'object')) {
			this.i18n = { ...this.i18nFallback, ...this.i18nOther[lang] };
		} else {
			this.i18n = { ...this.i18nFallback, ...this.i18n };
		}
	}

	/** For a new article (with FlaggedRevs). */
	initCurrentRevision() {
		const container = document.querySelector('#mw-fr-revision-messages');
		if (!container || !this.curId) {
			return false;
		}

		const toolbar = this.createToolbar();
		toolbar.append(
			this.createButton('copy-revision', this.i18n.copyRevision,
				() => this.copyRevision(this.curId)),
			this.settings.createPromptControls()
		);
		container.append(toolbar);
		return true;
	}

	/** For diff view. */
	initDiff() {
		this.initDiffOld();
		return this.initDiffNewer();
	}
	initDiffNewer() {
		const container = document.querySelector('.diff-title .diff-side-added');
		if (!container || !this.newId) {
			return false;
		}
		const toolbar = this.createToolbar();
		toolbar.append(
			this.createButton('copy-diff', this.i18n.copyDiff, () => this.copyDiff()),
			this.createButton('copy-revision', this.i18n.copyRevision, () => this.copyRevision(this.newId))
		);
		toolbar.append(this.settings.createPromptControls());
		container.append(toolbar);
		return true;
	}
	initDiffOld() {
		const container = document.querySelector('.diff-title .diff-side-deleted');
		if (!container || !this.oldId) {
			return;
		}
		const toolbar = this.createToolbar();
		toolbar.append(
			this.createButton('copy-revision', this.i18n.copyRevision, () => this.copyRevision(this.oldId))
		);
		container.append(toolbar);
	}

	createToolbar() {
		const toolbar = document.createElement('div');
		toolbar.className = 'diff-tools';
		return toolbar;
	}

	/** Clipboard button. */
	createButton(className, label, callback) {
		const button = document.createElement('button');
		button.className = className;
		button.type = 'button';
		button.textContent = label + '📋';

		button.addEventListener('click', async () => {
			button.disabled = true;
			button.textContent = label + '…';
			button.setAttribute('aria-busy', 'true');

			try {
				await callback();
			} catch (error) {
				mw.notify(error.message || String(error), { type: 'error' });
			} finally {
				button.disabled = false;
				button.textContent = label + '📋';
				button.removeAttribute('aria-busy');
			}
		});

		return button;
	}

	/** @private Copy text to clipboard. */
	async copyText(text) {
		await navigator.clipboard.writeText(text);
		mw.notify(this.i18n.copied);
	}
	/** @private Copy cached text or fetch it first. */
	async copyCached(key, fetchFun, prompt = '') {
		if (!this.revisionCache.has(key)) {
			this.revisionCache.set(key, await fetchFun());
		}
		let text = this.revisionCache.get(key);
		if (this.settings.withPrompt && prompt) text = prompt + '\n\n' + text;
		await this.copyText(text);
	}

	/** Copy rev to clipboard (cached). */
	async copyRevision(revisionId) {
		let fetchFun = async () => {
			const rev = await this.revapi.getRevisionText(revisionId);
			return [
				`${this.i18n.article}: ${mw.config.get('wgTitle')}`,
				`${this.i18n.editAuthor}: ${rev.user ? rev.user : this.i18n.unknownAuthor}`,
				`${this.i18n.editComment}: ${rev.comment ? rev.comment : '–'}`,
				'',
				'```\n' + rev.text + '\n```',
			].join('\n');
		};
		await this.copyCached(revisionId, fetchFun,
			this.i18n.genAiPromptRevision
		);
	}

	/** Copy diff data to clipboard (cached). */
	async copyDiff() {
		const key = this.oldId + '.' + this.newId;
		let fetchFun = async () => {
			const diff = await this.revapi.getDiffText(this.oldId, this.newId);
			return [
				`${this.i18n.article}: ${mw.config.get('wgTitle')}`,
				`${this.i18n.editAuthor}: ${diff.user ? diff.user : this.i18n.unknownAuthor}`,
				`${this.i18n.editComment}: ${diff.comment ? diff.comment : '–'}`,
				'',
				'```\n' + diff.text + '\n```',
			].join('\n');
		};
		await this.copyCached(key, fetchFun, this.i18n.genAiPromptDiff);
	}
}

// </nowiki>