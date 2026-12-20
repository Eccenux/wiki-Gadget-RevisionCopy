/**
	Revision Copy Tools.

	Autorzy/rki:
	* [[:pl:User:Nux|Maciej Nux Jaros]]

<nowiki>
**/
class RevisionCopyTools {
	constructor() {
		this.oldId = mw.config.get('wgDiffOldId');
		this.newId = mw.config.get('wgDiffNewId');
		this.pageName = mw.config.get('wgPageName');
		/** Revision text cache. */
		this.revisionCache = new Map();
	}

	init() {
		const container = document.querySelector('.diff-title .diff-side-added');
		if (!container || !this.newId) {
			return;
		}

		const toolbar = document.createElement('div');
		toolbar.className = 'diff-tools';
		toolbar.append(
			this.createButton('Kopiuj diff', () => this.copyDiff()),
			this.createButton('Kopiuj wikikod', () => this.copyRevision(this.newId))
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
		mw.notify('Skopiowano do schowka');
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