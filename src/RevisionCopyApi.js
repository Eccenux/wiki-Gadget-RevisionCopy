/**
 * API helper.
 */
export class RevisionCopyApi {
	constructor() {
	}
	/** Read rev wikitext with metadata. */
	async getRevisionText(revisionId) {
		const api = new mw.Api();
		const data = await api.get({
			action: 'query',
			prop: 'revisions',
			revids: revisionId,
			rvprop: 'content|user|comment',
			rvslots: 'main',
			formatversion: 2,
		});

		const page = data.query && data.query.pages && data.query.pages[0];
		const revision = page && page.revisions && page.revisions[0];
		const main = revision && revision.slots && revision.slots.main;

		if (!main || main.content == null) {
			throw new Error('Revision content unavailable');
		}

		return {
			text: main.content,
			user: revision.user != null ? revision.user : null,
			comment: revision.comment != null ? revision.comment : null,
		};
	}

	/** Read unified diff with revision metadata. */
	async getDiffText(old, newer) {
		const diff = await this.getDiff(old, newer);
		return {
			text: await this.parseDiff(diff.body),
			user: diff.touser != null ? diff.touser : null,
			comment: diff.tocomment != null ? diff.tocomment : null,
		};
	}
	/** @private Read diff data. */
	async getDiff(old, newer) {
		const api = new mw.Api();
		const data = await api.get({
			action: 'compare',
			fromrev: old,
			torev: newer,
			difftype: 'unified',
			prop: 'diff|user|comment',
			formatversion: 2,
		});

		return data.compare;
	}
	/** @private Parse diff data. */
	async parseDiff(body) {
		const doc = new DOMParser().parseFromString(body, 'text/html');
		const pre = doc.querySelector('pre');
		return pre ? pre.textContent : '';
	}
}
