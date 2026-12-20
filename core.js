/**
	Revision Copy Tools.

	https://github.com/Eccenux/wiki-Gadget-RevisionCopy/blob/main/README.md

	Autorzy/rki:
	* [[:pl:User:Nux|Maciej Nux Jaros]]

<nowiki>
**/
class RevisionCopyTools {
	constructor() {
		this.oldId = mw.config.get('wgDiffOldId');
		this.newId = mw.config.get('wgDiffNewId');
		this.curId = mw.config.get('wgCurRevisionId');
		this.pageName = mw.config.get('wgPageName');
		/** Revision text cache. */
		this.revisionCache = new Map();

		/**
		 * Default translations.
		 * Use the `userjs.revcopytools.preinit` hook to override them.
		 */
		this.i18n = {
			copyDiff: 'Kopiuj diff',
			copyRevision: 'Kopiuj wikikod',
			copied: 'Skopiowano do schowka',
		};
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
		if ((lang in this.i18nOther) && (typeof this.i18nOther[lang] === 'object')) {
			this.i18n = { ...this.i18n, ...this.i18nOther[lang] };
		}
	}

	/** For diff view. */
	initDiff() {
		const container = document.querySelector('.diff-title .diff-side-added');
		if (!container || !this.newId) {
			return;
		}

		const toolbar = document.createElement('div');
		toolbar.className = 'diff-tools';
		toolbar.append(
			this.createButton(this.i18n.copyDiff, () => this.copyDiff()),
			this.createButton(this.i18n.copyRevision, () => this.copyRevision(this.newId))
		);

		container.append(toolbar);
	}

	/** Clipboard button. */
	createButton(label, callback) {
		const button = document.createElement('button');
		button.type = 'button';
		button.textContent = label + '📋';

		button.addEventListener('click', async () => {
			button.disabled = true;
			button.textContent = label + '…';
			button.setAttribute('aria-busy', 'true');

			try {
				await callback();
			} catch (error) {
				mw.notify(error.message, { type: 'error' });
			} finally {
				button.disabled = false;
				button.textContent = label + '📋';
				button.removeAttribute('aria-busy');
			}
		});

		return button;
	}

	/** Read rev wikitext. */
	async getRevisionText(revisionId) {
		const url = mw.util.getUrl(this.pageName, {
			action: 'raw',
			oldid: revisionId
		});

		const response = await fetch(url);
		if (!response.ok) {
			throw new Error(`HTTP ${response.status}`);
		}

		return response.text();
	}

	/** @private Copy text to clipboard. */
	async copyText(text) {
		await navigator.clipboard.writeText(text);
		mw.notify(this.i18n.copied);
	}

	/** Copy rev to clipboard (cached). */
	async copyRevision(revisionId) {
		if (!this.revisionCache.has(revisionId)) {
			const text = await this.getRevisionText(revisionId);
			this.revisionCache.set(revisionId, text);
		}
		await this.copyText(this.revisionCache.get(revisionId));
	}
}

mw.loader.using('mediawiki.util').then(() => {
	$(function () {
		new RevisionCopyTools().init();
	});
});

// </nowiki>