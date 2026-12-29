/**
	Revision Copy Tools (RCT).

	https://github.com/Eccenux/wiki-Gadget-RevisionCopy/blob/main/README.md

	Authors:
	* [[:pl:User:Nux|Maciej Nux Jaros]]

<nowiki>
**/
(() => {
  // src/RevisionCopyTools.js
  var RevisionCopyTools = class {
    /**
     * @param {RevisionCopyApi} revapi 
     * @param {RevisionCopySettings} settings
     */
    constructor(revapi, settings) {
      this.revapi = revapi;
      this.settings = settings;
      this.oldId = mw.config.get("wgDiffOldId");
      this.newId = mw.config.get("wgDiffNewId");
      this.curId = mw.config.get("wgCurRevisionId");
      this.revisionCache = /* @__PURE__ */ new Map();
      let wikiShort = mw.config.get("wgWikiID");
      this.i18n = {
        copyDiff: "Kopiuj diff",
        copyRevision: "Kopiuj wikikod",
        copied: "Skopiowano do schowka",
        genAiPromptDiff: wikiShort + ": Oce\u0144 diff. Podaj prawdopodobie\u0144stwo u\u017Cycia genSI (tylko dla wi\u0119kszych zmian), sprawd\u017A poprawno\u015B\u0107 ISBN oraz poprawno\u015B\u0107 link\xF3w w przypisach (czy dzia\u0142aj\u0105), og\xF3lnie sprawd\u017A poprawno\u015B\u0107 i wiarygodno\u015B\u0107 przypis\xF3w.",
        genAiPromptRevision: wikiShort + ": Podaj prawdopodobie\u0144stwo u\u017Cycia genSI, sprawd\u017A poprawno\u015B\u0107 ISBN oraz poprawno\u015B\u0107 link\xF3w w przypisach (czy dzia\u0142aj\u0105), og\xF3lnie sprawd\u017A poprawno\u015B\u0107 i wiarygodno\u015B\u0107 przypis\xF3w.",
        withPrompt: "Z promptem",
        promptSettings: "Ustawienia prompt\xF3w",
        promptDiff: "Dla diff\xF3w",
        promptRevision: "Dla wikikodu",
        reset: "Przywr\xF3\u0107 domy\u015Blne",
        cancel: "Anuluj",
        save: "Zapisz",
        article: "Artyku\u0142",
        editAuthor: "Autor edycji",
        editComment: "Opis zmian",
        unknownAuthor: "Nieznany lub ukryty"
      };
      this.i18n.genAiPromptRevision = this.i18n.genAiPromptDiff;
      this.i18nOther = {
        en: {
          copyDiff: "Copy diff",
          copyRevision: "Copy wikitext",
          copied: "Copied to clipboard",
          genAiPromptDiff: wikiShort + ": Assess this diff. Check the likelihood of generative AI use (for large changes), verify ISBNs, check whether reference links are working, and assess the accuracy and reliability of references overall.",
          genAiPromptRevision: wikiShort + ": Assess the likelihood of generative AI use, verify ISBNs, check whether reference links are working, and assess the accuracy and reliability of references overall.",
          withPrompt: "With prompt",
          promptSettings: "Prompt settings",
          promptDiff: "Diff prompt",
          promptRevision: "Wikitext prompt",
          reset: "Restore defaults",
          cancel: "Cancel",
          save: "Save",
          article: "Article",
          editAuthor: "Edit author",
          editComment: "Edit summary",
          unknownAuthor: "Unknown or hidden"
        }
      };
      const siteLang = mw.config.get("wgContentLanguage");
      this.i18nFallback = {
        ...this.i18n,
        ...siteLang === "pl" ? {} : this.i18nOther.en
      };
    }
    init() {
      mw.hook("userjs.revcopytools.preinit").fire(this);
      this.initI18n();
      this.settings.init(this.i18n);
      if (!this.initDiff()) {
        this.initCurrentRevision();
      }
      mw.hook("userjs.revcopytools.ready").fire(this);
    }
    /** Prepare translations. */
    initI18n(lang) {
      if (typeof lang != "string") lang = mw.config.get("wgUserLanguage");
      if (this.i18nOther && lang in this.i18nOther && typeof this.i18nOther[lang] === "object") {
        this.i18n = { ...this.i18nFallback, ...this.i18nOther[lang] };
      } else {
        this.i18n = { ...this.i18nFallback, ...this.i18n };
      }
    }
    /** For a new article (with FlaggedRevs). */
    initCurrentRevision() {
      const container = document.querySelector("#mw-fr-revision-messages");
      if (!container || !this.curId) {
        return false;
      }
      const toolbar = this.createToolbar();
      toolbar.append(
        this.createButton(
          "copy-revision",
          this.i18n.copyRevision,
          () => this.copyRevision(this.curId)
        ),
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
      const container = document.querySelector(".diff-title .diff-side-added");
      if (!container || !this.newId) {
        return false;
      }
      const toolbar = this.createToolbar();
      toolbar.append(
        this.createButton("copy-diff", this.i18n.copyDiff, () => this.copyDiff()),
        this.createButton("copy-revision", this.i18n.copyRevision, () => this.copyRevision(this.newId))
      );
      toolbar.append(this.settings.createPromptControls());
      container.append(toolbar);
      return true;
    }
    initDiffOld() {
      const container = document.querySelector(".diff-title .diff-side-deleted");
      if (!container || !this.oldId) {
        return;
      }
      const toolbar = this.createToolbar();
      toolbar.append(
        this.createButton("copy-revision", this.i18n.copyRevision, () => this.copyRevision(this.oldId))
      );
      container.append(toolbar);
    }
    createToolbar() {
      const toolbar = document.createElement("div");
      toolbar.className = "diff-tools";
      return toolbar;
    }
    /** Clipboard button. */
    createButton(className, label, callback) {
      const button = document.createElement("button");
      button.className = className;
      button.type = "button";
      button.textContent = label + "\u{1F4CB}";
      button.addEventListener("click", async () => {
        button.disabled = true;
        button.textContent = label + "\u2026";
        button.setAttribute("aria-busy", "true");
        try {
          await callback();
        } catch (error) {
          mw.notify(error.message || String(error), { type: "error" });
        } finally {
          button.disabled = false;
          button.textContent = label + "\u{1F4CB}";
          button.removeAttribute("aria-busy");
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
    async copyCached(key, fetchFun, prompt = "") {
      if (!this.revisionCache.has(key)) {
        this.revisionCache.set(key, await fetchFun());
      }
      let text = this.revisionCache.get(key);
      if (this.settings.withPrompt && prompt) text = prompt + "\n\n" + text;
      await this.copyText(text);
    }
    /** Copy rev to clipboard (cached). */
    async copyRevision(revisionId) {
      let fetchFun = async () => {
        const rev = await this.revapi.getRevisionText(revisionId);
        return [
          `${this.i18n.article}: ${mw.config.get("wgTitle")}`,
          `${this.i18n.editAuthor}: ${rev.user ? rev.user : this.i18n.unknownAuthor}`,
          `${this.i18n.editComment}: ${rev.comment ? rev.comment : "\u2013"}`,
          "",
          "```\n" + rev.text + "\n```"
        ].join("\n");
      };
      await this.copyCached(
        revisionId,
        fetchFun,
        this.i18n.genAiPromptRevision
      );
    }
    /** Copy diff data to clipboard (cached). */
    async copyDiff() {
      const key = this.oldId + "." + this.newId;
      let fetchFun = async () => {
        const diff = await this.revapi.getDiffText(this.oldId, this.newId);
        return [
          `${this.i18n.article}: ${mw.config.get("wgTitle")}`,
          `${this.i18n.editAuthor}: ${diff.user ? diff.user : this.i18n.unknownAuthor}`,
          `${this.i18n.editComment}: ${diff.comment ? diff.comment : "\u2013"}`,
          "",
          "```\n" + diff.text + "\n```"
        ].join("\n");
      };
      await this.copyCached(key, fetchFun, this.i18n.genAiPromptDiff);
    }
  };

  // src/RevisionCopySettings.js
  var RevisionCopySettings = class {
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
      this.promptStorageKey = "userjs.revcopytools.withPrompt";
      this.withPrompt = mw.storage.get(this.promptStorageKey) === "1";
      window.addEventListener("storage", (event) => {
        if (event.key === this.promptStorageKey || event.key === null) {
          this.withPrompt = mw.storage.get(this.promptStorageKey) === "1";
          this.syncPromptCheckboxes();
        }
      });
    }
    /** Update and persist prompt preference. */
    setWithPrompt(value) {
      this.withPrompt = Boolean(value);
      mw.storage.set(this.promptStorageKey, this.withPrompt ? "1" : "0");
      this.syncPromptCheckboxes();
    }
    /** Synchronize checkboxes within the current page. */
    syncPromptCheckboxes() {
      document.querySelectorAll(".diff-tools .with-prompt").forEach((input) => {
        input.checked = this.withPrompt;
      });
    }
    /** Create prompt checkbox and settings button. */
    createPromptControls() {
      const container = document.createElement("span");
      container.className = "prompt-controls";
      const label = document.createElement("label");
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.className = "with-prompt";
      checkbox.checked = this.withPrompt;
      checkbox.addEventListener("change", () => {
        this.setWithPrompt(checkbox.checked);
      });
      label.append(checkbox, this.i18n.withPrompt);
      const settings = document.createElement("button");
      settings.type = "button";
      settings.textContent = "\u2699";
      settings.title = this.i18n.promptSettings;
      settings.setAttribute("aria-label", settings.title);
      settings.addEventListener("click", () => this.openPromptSettings());
      container.append(label, settings);
      return container;
    }
    /** Load custom prompts, preserving translated defaults. */
    initPromptSettings() {
      this.promptSettingsKey = "userjs.revcopytools.prompts";
      this.defaultPrompts = {
        diff: this.i18n.genAiPromptDiff,
        revision: this.i18n.genAiPromptRevision
      };
      this.loadPromptSettings();
      window.addEventListener("storage", (event) => {
        if (event.key === this.promptSettingsKey || event.key === null) {
          this.loadPromptSettings();
        }
      });
    }
    /** Apply stored prompts. */
    loadPromptSettings() {
      const prompts = mw.storage.getObject(this.promptSettingsKey);
      this.i18n.genAiPromptDiff = prompts && prompts.diff || this.defaultPrompts.diff;
      this.i18n.genAiPromptRevision = prompts && prompts.revision || this.defaultPrompts.revision;
    }
    /** Open prompt settings dialog. */
    openPromptSettings() {
      const dialog = document.createElement("dialog");
      dialog.className = "revcopytools-settings";
      const form = document.createElement("form");
      form.method = "dialog";
      const createField = (title, value) => {
        const label = document.createElement("label");
        const textarea = document.createElement("textarea");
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
      const toolbar = document.createElement("div");
      toolbar.className = "rct-toolbar";
      form.append(toolbar);
      const createButton = (key, value, type = "submit") => {
        const button = document.createElement("button");
        button.type = type;
        button.textContent = this.i18n[key];
        button.className = key;
        button.value = value;
        toolbar.append(button);
        return button;
      };
      createButton("save", "save");
      createButton("cancel", "cancel");
      const reset = createButton("reset", "", "button");
      reset.addEventListener("click", () => {
        diff.value = this.defaultPrompts.diff;
        revision.value = this.defaultPrompts.revision;
      });
      dialog.addEventListener("close", () => {
        if (dialog.returnValue === "save") {
          const prompts = {
            diff: diff.value,
            revision: revision.value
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
  };

  // src/RevisionCopyApi.js
  var RevisionCopyApi = class {
    constructor() {
    }
    /** Read rev wikitext with metadata. */
    async getRevisionText(revisionId) {
      const api = new mw.Api();
      const data = await api.get({
        action: "query",
        prop: "revisions",
        revids: revisionId,
        rvprop: "content|user|comment",
        rvslots: "main",
        formatversion: 2
      });
      const page = data.query && data.query.pages && data.query.pages[0];
      const revision = page && page.revisions && page.revisions[0];
      const main = revision && revision.slots && revision.slots.main;
      if (!main || main.content == null) {
        throw new Error("Revision content unavailable");
      }
      return {
        text: main.content,
        user: revision.user != null ? revision.user : null,
        comment: revision.comment != null ? revision.comment : null
      };
    }
    /** Read unified diff with revision metadata. */
    async getDiffText(old, newer) {
      const diff = await this.getDiff(old, newer);
      return {
        text: await this.parseDiff(diff.body),
        user: diff.touser != null ? diff.touser : null,
        comment: diff.tocomment != null ? diff.tocomment : null
      };
    }
    /** @private Read diff data. */
    async getDiff(old, newer) {
      const api = new mw.Api();
      const data = await api.get({
        action: "compare",
        fromrev: old,
        torev: newer,
        difftype: "unified",
        prop: "diff|user|comment",
        formatversion: 2
      });
      return data.compare;
    }
    /** @private Parse diff data. */
    async parseDiff(body) {
      const doc = new DOMParser().parseFromString(body, "text/html");
      const pre = doc.querySelector("pre");
      return pre ? pre.textContent : "";
    }
  };

  // src/main.css
  var main_default = `.diff-tools{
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

/* settings */
.diff-tools .prompt-controls {
	display: inline-flex;
	align-items: center;
	gap: 6px;

	label {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		cursor: pointer;
	}

	button::before {
		display: none;
	}
}
.revcopytools-settings {
	width: min(600px, 90vw);
	box-sizing: border-box;
	background: var(--background-color-base, #fff);
	color: var(--color-base, #202122);
	border: 1px solid var(--border-color-base, #a2a9b1);
	border-radius: 4px;
	padding: 1em;

	label {
		display: block;
		margin-bottom: 1em;
	}

	textarea {
		display: block;
		width: 100%;
		box-sizing: border-box;
		font: inherit;
		color: inherit;
		background: inherit;
	}

	button {
		margin-inline-end: 6px;
	}
	
	.rct-toolbar {
		display: flex;
		gap: 4px;

		.reset {
			margin-inline-start: auto;
		}
	}
}
`;

  // src/main.js
  mw.loader.using([
    "mediawiki.util",
    "mediawiki.api"
  ]).then(() => {
    mw.util.addCSS(main_default);
    $(function() {
      let api = new RevisionCopyApi();
      let settings = new RevisionCopySettings();
      new RevisionCopyTools(api, settings).init();
    });
  });
})();
// </nowiki>
