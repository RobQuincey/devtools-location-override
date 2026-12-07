## Submitting Bug Reports

Please use the [GitHub issue tracker](https://github.com/RobQuincey/devtools-location-override/issues). Before creating a new issue, do a quick search to see if the problem has been reported already.

## Contributing Code

See the developing section in the [`README`](README.md) to learn how to get started developing.

### Translations

The extension uses Chromium's built-in localization. English is the default in
[`_locales/en/messages.json`](_locales/en/messages.json); the German catalog
[`_locales/de/messages.json`](_locales/de/messages.json) and the French and
Spanish catalogs are complete examples.
To add a language:

1. Copy that file to `_locales/<locale>/messages.json`, using a
   [supported Chromium locale code](https://developer.chrome.com/docs/extensions/reference/api/i18n#locales)
   such as `fr` or `pt_BR`.
2. Translate the `message` values, keeping message keys, named placeholders
   and their `content` values intact. Placeholders can be reordered; keep the
   `$LINK$` placeholder in `your_presets` and the `$VALUE$` placeholders in
   `file_info_name`, `file_info_points`, and `file_info_duration` exactly once.
   Set `locale_language` to the catalog's BCP 47 language tag (for example,
   `pt-BR` for `pt_BR`) so assistive technology can identify the language.
   Descriptions and examples provide context and do not appear in the interface.
3. Run `npm test` and `npm run lint`, reload the unpacked extension, and reopen
   DevTools with the browser UI language set to the target locale. Check the
   extension name, panel, route and preset workflows, and fallback to English
   for missing messages. For packaging, run `npm run pack-chrome`.

The browser chooses the locale automatically, falling back from regional to
language catalogs and then English. There is no language selector or remote
translation service. Numeric input and display retain their existing formats;
right-to-left layout support is not yet implemented. The standalone test page
and diagnostic console messages are not localized.

Our preferred means of receiving contributions is through [pull requests](https://help.github.com/articles/using-pull-requests). Make sure
that your pull request follows our pull request guidelines below before submitting it.

Before starting work on a feature or issue, make sure you let us know by adding a comment to the relevant issue in the issue tracker.

If you are looking to build new functionality or change something quite significantly, please check with us before starting work to make sure 
it is something we are happy for you to do.

## Contributor License Agreement

Your contribution will be under our [license](https://github.com/RobQuincey/devtools-location-override/blob/main/LICENSE) as per [GitHub's terms of service](https://help.github.com/articles/github-terms-of-service/#6-contributions-under-repository-license).


## Pull request guidelines

Before working on a pull request, create an issue explaining what you want to contribute. This ensures that your pull request won't go unnoticed, and that you are not contributing something that is not suitable for the project. Once a core developer has set the `accepted` label on the issue, you can submit a pull request. The pull request description should reference the original issue.

Your pull request must:

 * Pass any tests or CI builds

 * Address a single issue or add a single item of functionality

 * Contain a clean history of small, incremental, logically separate commits

 * Use clear commit messages

 * Be possible to merge automatically

Pull requests should merge into the `main` branch.

### Address a single issue or add a single item of functionality

Please submit separate pull requests for separate issues. This allows each to
be reviewed on its own merits.

### Contain a clean commit history

The commit history explains to the reviewer the series of modifications to the
code that you have made and breaks the overall contribution into a series of
easily-understandable chunks. Try not to submit commits that change thousands
of lines or that contain more than one distinct logical change.

### Use clear commit messages

Commit messages should be short, begin with a verb in the imperative, and
contain no trailing punctuation.

Please keep the header line short where possible.

### Be possible to merge automatically

Occasionally other changes to `main` might mean that your pull request cannot
be merged automatically. In this case you may need to rebase your branch on a
more recent `main`, resolve any conflicts, and `git push --force` to update
your branch so that it can be merged automatically.