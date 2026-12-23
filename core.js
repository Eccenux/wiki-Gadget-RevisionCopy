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
		toolbar.style.cssText = `margin-top: 1em;`;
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
	async copyCached(key, fetchFun) {
		if (!this.revisionCache.has(key)) {
			this.revisionCache.set(key, await fetchFun());
		}
		await this.copyText(this.revisionCache.get(key));
	}

	/** Copy rev to clipboard (cached). */
	async copyRevision(revisionId) {
		await this.copyCached(revisionId, () =>
			this.revapi.getRevisionText(revisionId)
		);
	}

	/** Copy diff to clipboard (cached). */
	async copyDiff() {
		const key = this.oldId + '.' + this.newId;
		await this.copyCached(key, () =>
			this.revapi.getDiffText(this.oldId, this.newId)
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

mw.loader.using([
	'mediawiki.util',
	'mediawiki.api'
]).then(() => {
	$(function () {
		let api = new RevisionCopyApi();
		(new RevisionCopyTools(api)).init();
	});
});

// </nowiki>