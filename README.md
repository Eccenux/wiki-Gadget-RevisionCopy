# RevCopyTools

A MediaWiki gadget created to make it easy to copy wikitext from diff etc. Should be helpful in reviews.

Install in your common.js:
```js
mw.loader.load('https://pl.wikipedia.org/w/index.php?title=MediaWiki:Gadget-revcopy-tools-core.js&action=raw&ctype=text/javascript');
```

## Features

- Copy changes between revisions in the unified diff format.
- Copy the full wikitext of a revision in a diff.
- Copy the full wikitext of a current revision (no matter if in a diff or not).

## Purpose

RevCopyTools (RCT) simplifies reviewing Wikipedia edits using generative AI (genAI). You can use the copied text with your favorite genAI chat to check either a diff or the full text. Content is copied to the clipboard (rather than automatically submitted to an AI provider) so you can easily use your own subscription and your own AI settings.

You can also use it to check for typos, etc., or for editing in an external editor.

## GUI

<img alt="enwiki diff screen" src="https://raw.githubusercontent.com/Eccenux/wiki-Gadget-RevisionCopy/refs/heads/main/img/diff-en.png">
