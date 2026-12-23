/**
	Revision Copy Tools.

	https://github.com/Eccenux/wiki-Gadget-RevisionCopy/blob/main/README.md

	Autorzy/rki:
	* [[:pl:User:Nux|Maciej Nux Jaros]]

<nowiki>
**/
class RevisionCopyTools {
	/**
	 * @param {RevisionCopyApi} revapi 
	 */
	constructor(revapi) {
		this.revapi = revapi;
		// page ~const
		this.oldId = mw.config.get('wgDiffOldId');
		this.newId = mw.config.get('wgDiffNewId');
		this.curId = mw.config.get('wgCurRevisionId');
		/** Revision text cache. */
		this.revisionCache = new Map();

		let wikiShort = mw.config.get('wgWikiID');

		/**
		 * Default translations.
		 * Use the `userjs.revcopytools.preinit` to set up this and other i18n props
		 * or use `...ready` hook to override final i18n.
		 */
		this.i18n = {
			copyDiff: 'Kopiuj diff',
			copyRevision: 'Kopiuj wikikod',
			copied: 'Skopiowano do schowka',
			genAiPromptDiff: wikiShort + ': Podaj prawdopodobieństwo użycia genSI, sprawdź poprawność ISBN oraz poprawność linków w przypisach (czy działają), ogólnie sprawdź poprawność i wiarygodność przypisów.',
			genAiPromptRevision: '',
		};
		this.i18n.genAiPromptRevision = this.i18n.genAiPromptDiff;
		this.i18nFallback = this.i18n;
		this.i18nOther = {
			en: {
				copyDiff: 'Copy diff',
				copyRevision: 'Copy wikitext',
				copied: 'Copied to clipboard',
			},
		};
	}

	init() {
		mw.hook('userjs.revcopytools.preinit').fire(this);
		this.initI18n();
		this.initDiff();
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

	/** For diff view. */
	initDiff() {
		this.initDiffOld();
		this.initDiffNewer();
	}
	initDiffNewer() {
		const container = document.querySelector('.diff-title .diff-side-added');
		if (!container || !this.newId) {
			return;
		}
		const toolbar = this.createToolbar();
		toolbar.append(
			this.createButton('copy-diff', this.i18n.copyDiff, () => this.copyDiff()),
			this.createButton('copy-revision', this.i18n.copyRevision, () => this.copyRevision(this.newId))
		);
		container.append(toolbar);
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
		if (prompt) text = prompt + '\n\n```\n' + text + '\n```';
		await this.copyText(text);
	}

	/** Copy rev to clipboard (cached). */
	async copyRevision(revisionId) {
		await this.copyCached(revisionId, () => this.revapi.getRevisionText(revisionId),
			this.i18n.genAiPromptRevision
		);
	}

	/** Copy diff to clipboard (cached). */
	async copyDiff() {
		const key = this.oldId + '.' + this.newId;
		await this.copyCached(key, () => this.revapi.getDiffText(this.oldId, this.newId),
			this.i18n.genAiPromptDiff
		);
	}
}
class RevisionCopyApi {
	constructor() {
	}
	/** Read rev wikitext. */
	async getRevisionText(revisionId) {
		const url = mw.util.wikiScript() + '?' + new URLSearchParams({
			action: 'raw',
			oldid: revisionId,
		});

		const response = await fetch(url);
		if (!response.ok) {
			throw new Error(`HTTP ${response.status}`);
		}

		return response.text();
	}
	/** Read unified diff. */
	async getDiffText(old, newer) {
		let body = await this.getDiff(old, newer);
		return await this.parseDiff(body);
	}
	/** @private Read diff data. */
	async getDiff(old, newer) {
		const api = new mw.Api();
		const data = await api.get({
			action: 'compare',
			fromrev: old,
			torev: newer,
			difftype: 'unified',
			prop: 'diff',
			formatversion: 2,
		});

		return data.compare.body;
	}
	/** @private Parse diff data. */
	async parseDiff(body) {
		const doc = new DOMParser().parseFromString(body, 'text/html');
		const pre = doc.querySelector('pre');
		return pre ? pre.textContent : '';
	}
}

/** CSS */
let RevisionCopyToolsCss = `
.diff-tools{
	display: flex;
	justify-content: center;
	flex-wrap: wrap;
	gap: 6px;
	margin-top: 1em;

	button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		padding: 4px 10px;
		min-height: 28px;
		box-sizing: border-box;
		border: 1px solid var(--border-color-base, #a2a9b1);
		border-radius: 3px;
		background: var(--background-color-interactive-subtle, #f8f9fa);
		color: var(--color-base, #202122);
		cursor: pointer;
		transition: background-color 100ms, border-color 100ms;
	}

	.copy-diff {
		--copy-icon: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='none' stroke='black' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3 1H17V18H3Z M7 7H13M10 4.5V9.5 M7 13H13'/%3E%3C/svg%3E");
	}
	.copy-revision {
		--copy-icon: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='none' stroke='black' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3 2H18V18H3Z M8 6H6V14H8 M12 6H14V14H12'/%3E%3C/svg%3E");
	}

	button {
		&::before {
			content: '';
			width: 16px;
			height: 16px;
			flex: none;
			background-color: currentColor;
			mask: var(--copy-icon) center / contain no-repeat;
		}

		&:hover:not(:disabled) {
			background: var(--background-color-interactive-subtle--hover, #eaecf0);
		}

		&:active:not(:disabled) {
			background: var(--background-color-interactive-subtle--active, #dadde3);
		}

		&:focus-visible {
			outline: 2px solid var(--border-color-progressive, #36c);
			outline-offset: 2px;
		}

		&:disabled {
			opacity: 0.55;
			cursor: wait;
		}
	}
}
`;

mw.loader.using([
	'mediawiki.util',
	'mediawiki.api'
]).then(() => {
	mw.util.addCSS(RevisionCopyToolsCss);
	$(function () {
		let api = new RevisionCopyApi();
		(new RevisionCopyTools(api)).init();
	});
});

// </nowiki>