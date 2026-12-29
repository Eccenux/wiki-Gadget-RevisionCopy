import { RevisionCopyTools } from './RevisionCopyTools.js';
import { RevisionCopySettings } from './RevisionCopySettings.js';
import { RevisionCopyApi } from './RevisionCopyApi.js';
import RevisionCopyToolsCss from './main.css';

mw.loader.using([
	'mediawiki.util',
	'mediawiki.api'
]).then(() => {
	mw.util.addCSS(RevisionCopyToolsCss);
	$(function () {
		let api = new RevisionCopyApi();
		let settings = new RevisionCopySettings();
		(new RevisionCopyTools(api, settings)).init();
	});
});
