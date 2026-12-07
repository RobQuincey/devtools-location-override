function message(key, substitutions) {
    const text = chrome.i18n.getMessage(key, substitutions);
    if (!text) {
        throw new Error(`Missing localization message: ${key}`);
    }
    return text;
}

function localizeDocument() {
    const language = message('locale_language');
    document.documentElement.lang = language;

    const translationNotice = document.getElementById('translationNotice');
    if (translationNotice) {
        translationNotice.hidden = language.toLowerCase().split('-')[0] === 'en';
    }

    document.querySelectorAll('[data-i18n]').forEach(element => {
        element.textContent = message(element.dataset.i18n);
    });

    ['placeholder', 'title', 'aria-label'].forEach(attribute => {
        document.querySelectorAll(`[data-i18n-${attribute}]`).forEach(element => {
            element.setAttribute(attribute, message(element.getAttribute(`data-i18n-${attribute}`)));
        });
    });

    document.querySelectorAll('[data-i18n-rich]').forEach(element => {
        const link = element.querySelector('a');
        const marker = '__LOCALIZED_LINK__';
        const parts = message(element.dataset.i18nRich, marker).split(marker);
        if (!link || parts.length !== 2) {
            throw new Error(`Invalid localization link placeholder: ${element.dataset.i18nRich}`);
        }
        element.replaceChildren(document.createTextNode(parts[0]), link, document.createTextNode(parts[1]));
    });
}
