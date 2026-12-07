const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const catalog = JSON.parse(read('_locales/en/messages.json'));
const germanCatalog = JSON.parse(read('_locales/de/messages.json'));
const localizedCatalogs = Object.fromEntries(['en', 'de', 'fr', 'es'].map(locale => [
    locale,
    locale === 'en' ? catalog : JSON.parse(read(`_locales/${locale}/messages.json`))
]));

function getMessage(locale, key, substitutions = []) {
    const entry = locale[key] || catalog[key];
    if (!entry) return '';
    const values = Array.isArray(substitutions) ? substitutions : [substitutions];
    return entry.message.replace(/\$([A-Za-z0-9_]+)\$/g, (_, name) => {
        const placeholder = entry.placeholders?.[name.toLowerCase()];
        return placeholder ? placeholder.content.replace(/\$(\d)/g, (_, index) => values[index - 1] ?? '') : '';
    });
}

function makeContext(document, locale = {}, storage = {}, uiLanguage = 'en') {
    const context = vm.createContext({
        document,
        chrome: {
            i18n: {
                getMessage: (key, values) => getMessage(locale, key, values),
                getUILanguage: () => uiLanguage
            },
            storage: { local: {
                get: async () => ({ userPresets: storage.userPresets || [] }),
                set: async value => Object.assign(storage, value)
            } }
        },
        console,
        confirm: () => true,
        setTimeout,
        clearTimeout
    });
    vm.runInContext(read('i18n.js'), context);
    return context;
}

function loadPanel(context) {
    for (const match of read('panel.html').matchAll(/<script src="([^"]+)"><\/script>/g)) {
        if (match[1] !== 'i18n.js') vm.runInContext(read(match[1]), context);
    }
    return vm.runInContext('({ LocationOverridePanel, RouteSimulation, parseGeoJSON })', context);
}

test('all message references exist in the default catalog', () => {
    const manifest = JSON.parse(read('manifest.json'));
    assert.equal(manifest.default_locale, 'en');
    const sources = ['manifest.json', 'devtools.html', 'panel.html', 'devtools.js', 'panel.js',
        'route-simulation.js', 'route-parsers.js'];
    const patterns = [
        /__MSG_([A-Za-z0-9_]+)__/g,
        /data-i18n(?:-rich|-placeholder|-title|-aria-label)?="([^"]+)"/g,
        /\bmessage\(['"]([^'"]+)['"]/g
    ];
    for (const file of sources) {
        for (const pattern of patterns) {
            for (const match of read(file).matchAll(pattern)) {
                assert.ok(catalog[match[1]]?.message, `${file} references missing message ${match[1]}`);
            }
        }
    }
    for (const [key, entry] of Object.entries(catalog)) {
        assert.match(key, /^[A-Za-z0-9_]+$/);
        assert.ok(entry.message && entry.description, `${key} needs a message and translator context`);
        for (const match of entry.message.matchAll(/\$([A-Za-z0-9_]+)\$/g)) {
            assert.ok(entry.placeholders?.[match[1].toLowerCase()], `${key} has an undefined placeholder`);
        }
        for (const [name, placeholder] of Object.entries(entry.placeholders || {})) {
            assert.match(placeholder.content, /^\$[1-9]$/);
            assert.ok(placeholder.example, `${key}.${name} needs an example`);
            assert.ok(entry.message.toLowerCase().includes(`$${name.toLowerCase()}$`), `${key}.${name} is unused`);
        }
    }
});

test('localizes text and attributes safely and permits link reordering', () => {
    const text = { dataset: { i18n: 'ui_manual_override' }, textContent: '' };
    const input = {
        attributes: { 'data-i18n-placeholder': 'ui_enter_preset_name' },
        getAttribute(name) { return this.attributes[name]; },
        setAttribute(name, value) { this.attributes[name] = value; }
    };
    const link = { textContent: 'clear' };
    const rich = {
        dataset: { i18nRich: 'your_presets' },
        querySelector: () => link,
        replaceChildren(...children) { this.children = children; }
    };
    const document = {
        documentElement: {},
        getElementById: () => null,
        querySelectorAll(selector) {
            return ({
                '[data-i18n]': [text],
                '[data-i18n-placeholder]': [input],
                '[data-i18n-rich]': [rich]
            })[selector] || [];
        },
        createTextNode(value) { return { textContent: value }; }
    };
    const locale = {
        ui_manual_override: { message: '<translated>' },
        your_presets: {
            message: '$LINK$ before presets',
            placeholders: { link: { content: '$1' } }
        }
    };
    const context = makeContext(document, locale);
    vm.runInContext('localizeDocument()', context);
    assert.equal(document.documentElement.lang, 'en');
    assert.equal(text.textContent, '<translated>');
    assert.equal(input.attributes.placeholder, 'Enter preset name...');
    assert.equal(rich.children[1], link);
    assert.equal(rich.children[2].textContent, ' before presets');
    assert.throws(() => vm.runInContext("message('missing_key')", context), /Missing localization message/);
});

test('document language follows the selected catalog', () => {
    const document = {
        documentElement: {},
        getElementById: () => null,
        querySelectorAll: () => []
    };
    const context = makeContext(document, { locale_language: { message: 'fr-CA' } });
    vm.runInContext('localizeDocument()', context);
    assert.equal(document.documentElement.lang, 'fr-CA');
});

test('translation reminder selects messages for supported and unsupported browser languages', () => {
    const makeDocument = () => {
        const link = {
            dataset: { i18n: 'translation_contributing_guide' },
            textContent: 'contributing guide'
        };
        const notice = {
            hidden: true,
            dataset: { i18nRich: 'translation_review_notice' },
            querySelector: () => link,
            replaceChildren(...children) { this.children = children; }
        };
        return {
            documentElement: {},
            getElementById: id => id === 'translationNotice' ? notice : null,
            querySelectorAll: selector => ({
                '[data-i18n]': [link],
                '[data-i18n-rich]': [notice]
            })[selector] || [],
            createTextNode: value => ({ textContent: value }),
            notice,
            link
        };
    };

    for (const [locale, uiLanguage, noticeKey, linkKey] of [
        ['en', 'en-US', 'translation_review_notice_english', 'translation_contributing_guide'],
        ['fr', 'fr-CA', 'translation_review_notice', 'translation_contributing_guide'],
        ['es', 'es-419', 'translation_review_notice', 'translation_contributing_guide'],
        ['de', 'de-DE', 'translation_review_notice', 'translation_contributing_guide'],
        ['en', 'ja-JP', 'translation_unavailable_notice', 'translation_contribute_link']
    ]) {
        const document = makeDocument();
        vm.runInContext('localizeDocument()', makeContext(document, localizedCatalogs[locale], {}, uiLanguage));
        assert.equal(document.notice.hidden, false, uiLanguage);
        assert.equal(document.notice.dataset.i18nRich, noticeKey, uiLanguage);
        assert.ok(document.notice.children.includes(document.link), uiLanguage);
        assert.equal(document.link.textContent, getMessage(localizedCatalogs[locale], linkKey), uiLanguage);
        const renderedMessage = document.notice.children.map(child => child.textContent).join('');
        const expectedMessage = getMessage(localizedCatalogs[locale], noticeKey, '__LINK__')
            .replace('__LINK__', getMessage(localizedCatalogs[locale], linkKey));
        assert.equal(renderedMessage, expectedMessage, uiLanguage);
    }
});

test('German catalog covers all messages and preserves their placeholders', () => {
    assert.deepEqual(Object.keys(germanCatalog).sort(), Object.keys(catalog).sort());
    const placeholders = text => Array.from(
        text.matchAll(/\$([A-Za-z0-9_]+)\$/g), match => match[1].toLowerCase()
    ).sort();
    for (const [key, english] of Object.entries(catalog)) {
        const german = germanCatalog[key];
        assert.ok(german.message, `${key} needs a German message`);
        assert.deepEqual(placeholders(german.message), placeholders(english.message), key);
        assert.deepEqual(german.placeholders, english.placeholders, key);
    }
    assert.ok(germanCatalog.extension_description.message.length <= 132);
    assert.equal(getMessage(germanCatalog, 'preset_saved', 'Zuhause'),
        'Voreinstellung „Zuhause“ erfolgreich gespeichert!');
    assert.equal(getMessage(germanCatalog, 'progress_step', ['2', '10']), 'Schritt: 2 von 10');
});

test('French and Spanish catalogs cover all messages and preserve their placeholders', () => {
    const placeholders = text => Array.from(
        text.matchAll(/\$([A-Za-z0-9_]+)\$/g), match => match[1].toLowerCase()
    ).sort();
    for (const locale of ['fr', 'es']) {
        const translatedCatalog = localizedCatalogs[locale];
        assert.deepEqual(Object.keys(translatedCatalog).sort(), Object.keys(catalog).sort(), locale);
        for (const [key, english] of Object.entries(catalog)) {
            const translated = translatedCatalog[key];
            assert.ok(translated.message, `${locale}.${key} needs a message`);
            assert.deepEqual(placeholders(translated.message), placeholders(english.message), `${locale}.${key}`);
            assert.deepEqual(translated.placeholders, english.placeholders, `${locale}.${key}`);
        }
        assert.ok(translatedCatalog.extension_description.message.length <= 132, locale);
    }
});

test('German catalog localizes the document language and panel text', () => {
    const text = { dataset: { i18n: 'ui_manual_override' }, textContent: '' };
    const document = {
        documentElement: {},
        getElementById: () => null,
        querySelectorAll: selector => selector === '[data-i18n]' ? [text] : []
    };
    const context = makeContext(document, germanCatalog);
    vm.runInContext('localizeDocument()', context);
    assert.equal(document.documentElement.lang, 'de');
    assert.equal(text.textContent, 'Manuelle Überschreibung');
});

test('localized route progress allows substitutions in a different order', () => {
    const elements = Object.fromEntries(
        ['currentLatLine', 'currentLngLine', 'currentStepLine', 'currentTimeLine']
            .map(id => [id, { textContent: '' }])
    );
    const document = {
        addEventListener() {},
        getElementById: id => elements[id]
    };
    const locale = {
        progress_step: {
            message: '$TOTAL$ / $CURRENT$',
            placeholders: { current: { content: '$1' }, total: { content: '$2' } }
        }
    };
    const { RouteSimulation } = loadPanel(makeContext(document, locale));
    RouteSimulation.prototype.updateCurrentPointDisplay('50.000000', '-2.000000', '2', '10', 'now');
    assert.equal(elements.currentLatLine.textContent, 'Latitude: 50.000000°');
    assert.equal(elements.currentStepLine.textContent, '10 / 2');
});

test('numeric GeoJSON timestamps display as strings and still determine playback timing', async () => {
    const elements = Object.fromEntries(
        ['currentLatLine', 'currentLngLine', 'currentStepLine', 'currentTimeLine', 'progressText']
            .map(id => [id, { textContent: '' }])
    );
    elements.progressFill = { style: {} };
    elements.playbackSpeed = { value: '1' };
    elements.defaultInterval = { value: '1' };
    const document = { addEventListener() {}, getElementById: id => elements[id] };
    const context = makeContext(document);
    const getLocalizedMessage = context.chrome.i18n.getMessage;
    context.chrome.i18n.getMessage = (key, substitutions) => {
        if (substitutions !== undefined &&
            !(typeof substitutions === 'string' ||
                (Array.isArray(substitutions) && substitutions.every(value => typeof value === 'string')))) {
            throw new TypeError('Substitutions must be strings');
        }
        return getLocalizedMessage(key, substitutions);
    };
    context.chrome.tabs = { sendMessage: async () => {} };
    context.console = { error() {} };
    let delay;
    context.setTimeout = (callback, milliseconds) => { delay = milliseconds; return 1; };
    const { RouteSimulation, parseGeoJSON } = loadPanel(context);
    const route = Object.create(RouteSimulation.prototype);
    route.routeData = parseGeoJSON(JSON.stringify({
        type: 'FeatureCollection',
        features: [1700000000000, 1700000005000].map(time => ({
            type: 'Feature',
            properties: { time },
            geometry: { type: 'Point', coordinates: [-2, 50] }
        }))
    }));
    Object.assign(route, {
        tabId: 1,
        isPlaying: true,
        isPaused: false,
        currentIndex: 0,
        getAccuracy: () => 10,
        getRouteAdvancedOptions: () => ({ altitude: null, altitudeAccuracy: null, heading: null, speed: null }),
        showRouteStatus(text) { this.status = text; }
    });

    await route.simulateRoute();
    assert.equal(route.status, undefined);
    assert.equal(elements.currentTimeLine.textContent, 'Time: 1700000000000');
    assert.equal(route.routeData[0].timestamp, 1700000000000);
    assert.equal(route.currentIndex, 1);
    assert.equal(delay, 5000);

    route.updateCurrentPoint({ lat: 50, lng: -2, timestamp: '2025-01-01T00:00:00Z' }, 0);
    assert.equal(elements.currentTimeLine.textContent, 'Time: 2025-01-01T00:00:00Z');
    route.updateCurrentPoint({ lat: 50, lng: -2, timestamp: null }, 0);
    assert.equal(elements.currentTimeLine.textContent, 'Time: N/A');
});

test('route uploads use the parsers loaded by the panel for each supported format', async () => {
    const document = { addEventListener() {} };
    const context = makeContext(document);
    const point = {
        getAttribute: name => ({ lat: '50', lon: '-2' })[name],
        querySelector: name => ({ ele: { textContent: '12' }, time: { textContent: '2025-01-01' } })[name]
    };
    context.DOMParser = class {
        parseFromString(text, type) {
            assert.equal(type, 'application/xml');
            return {
                querySelectorAll(selector) {
                    if (text === 'kml' && selector === 'LineString coordinates') {
                        return [{ textContent: '-2,50,12' }];
                    }
                    if (text === 'gpx' && selector === 'trkpt') return [point];
                    return [];
                }
            };
        }
    };
    const { RouteSimulation } = loadPanel(context);
    const route = Object.create(RouteSimulation.prototype);
    route.readFileAsText = async file => file.content;
    route.displayFileInfo = async (name, count) => { route.info = { name, count }; };
    route.showRouteStatus = text => { throw new Error(`Unexpected status: ${text}`); };

    const geojson = JSON.stringify({
        type: 'Feature',
        properties: { time: '2025-01-01' },
        geometry: { type: 'Point', coordinates: [-2, 50, 12] }
    });
    for (const [name, content, timestamp] of [
        ['route.kml', 'kml', undefined],
        ['route.geojson', geojson, '2025-01-01'],
        ['route.json', geojson, '2025-01-01'],
        ['route.gpx', 'gpx', '2025-01-01']
    ]) {
        await route.handleFileUpload({ name, content, size: content.length });
        assert.deepEqual(route.info, { name, count: 1 });
        assert.equal(route.routeData[0].lat, 50);
        assert.equal(route.routeData[0].lng, -2);
        assert.equal(route.routeData[0].altitude, 12);
        assert.equal(route.routeData[0].timestamp, timestamp);
    }
});

test('route upload localizes known errors and hides unknown browser diagnostics', async () => {
    const elements = Object.fromEntries(
        ['fileInfo', 'routeSettings', 'routeProgress'].map(id => [id, { style: {} }])
    );
    const document = { addEventListener() {}, getElementById: id => elements[id] };
    const context = makeContext(document);
    context.console = { error() {} };
    const { RouteSimulation } = loadPanel(context);
    const route = {
        readFileAsText: async () => '',
        showRouteStatus(text) { this.status = text; }
    };
    await RouteSimulation.prototype.handleFileUpload.call(route, { name: 'route.gpx', size: 10 });
    assert.equal(route.status, 'Error loading file: File appears to be empty');
    route.readFileAsText = async () => { throw new Error('browser diagnostic'); };
    await RouteSimulation.prototype.handleFileUpload.call(route, { name: 'route.gpx', size: 10 });
    assert.equal(route.status, 'Error loading file. Check the console for details.');
    assert.equal(route.routeData, null);
});

test('file information uses safe, reorderable messages', async () => {
    const elements = Object.fromEntries(
        ['fileName', 'pointCount', 'routeDuration', 'defaultInterval', 'fileInfo', 'routeSettings']
            .map(id => [id, {
                value: '1.0',
                style: {},
                replaceChildren(...children) { this.children = children; }
            }])
    );
    const document = {
        addEventListener() {},
        getElementById: id => elements[id],
        createElement: () => ({ textContent: '' }),
        createTextNode: value => ({ textContent: value })
    };
    const locale = {
        file_info_name: {
            message: '$VALUE$ :file',
            placeholders: { value: { content: '$1' } }
        }
    };
    const { RouteSimulation } = loadPanel(makeContext(document, locale));
    const route = {
        applyInitialRouteOverride: async () => {},
        setFileInfo: RouteSimulation.prototype.setFileInfo
    };
    await RouteSimulation.prototype.displayFileInfo.call(route, '<route>.gpx', 2);
    const content = element => element.children.map(child => child.textContent).join('');
    assert.equal(content(elements.fileName), '<route>.gpx :file');
    assert.equal(content(elements.pointCount), 'Points: 2');
    assert.equal(content(elements.routeDuration), 'Duration: ~2s');
    assert.equal(elements.fileInfo.style.display, 'block');
});

test('applying an override retains numeric values and reports localized status', async () => {
    const values = {
        enableOverride: { checked: true },
        latitude: { value: '50.81367' },
        longitude: { value: '-2.47480' },
        accuracy: { value: '10' },
        heading: { value: '' },
        speed: { value: '' },
        altitude: { value: '' },
        altitudeAccuracy: { value: '' }
    };
    const document = { addEventListener() {}, getElementById: id => values[id] };
    const context = makeContext(document, { override_applied: { message: 'Applied translation' } });
    let sent;
    context.chrome.tabs = { sendMessage: async (tab, payload) => { sent = { tab, payload }; } };
    const { LocationOverridePanel } = loadPanel(context);
    const panel = {
        tabId: 7,
        validateInputs: () => true,
        saveSettings: async () => {},
        updateCurrentLocation() {},
        showStatus(text) { this.status = text; }
    };
    await LocationOverridePanel.prototype.applyOverride.call(panel);
    assert.equal(sent.tab, 7);
    assert.equal(sent.payload.action, 'setLocationOverride');
    assert.equal(sent.payload.data.latitude, 50.81367);
    assert.equal(sent.payload.data.longitude, -2.4748);
    assert.equal(panel.status, 'Applied translation');
});

test('preset names accept international scripts while rejecting invalid characters and long names', async () => {
    const values = {
        presetName: '', latitude: '50', longitude: '-2', accuracy: '10',
        heading: '', speed: '', altitude: '', altitudeAccuracy: ''
    };
    const document = {
        addEventListener() {},
        getElementById: id => ({ value: values[id] })
    };
    const storage = {};
    const { LocationOverridePanel } = loadPanel(makeContext(document, {}, storage));
    const panel = {
        validateInputs: () => true,
        hidePresetControls() {},
        displayPresets() {},
        showStatus(text) { this.status = text; }
    };
    for (const name of ['Home-1', '東京', 'Cafe\u0301', 'مَكان', 'क्\u200Dषेत्र']) {
        values.presetName = name;
        await LocationOverridePanel.prototype.saveCurrentAsPreset.call(panel);
        assert.equal(storage.userPresets.at(-1).name, name);
        assert.equal(panel.status, `Preset "${name}" saved successfully!`);
    }
    const count = storage.userPresets.length;
    for (const name of ['bad<script>', 'x'.repeat(31)]) {
        values.presetName = name;
        await LocationOverridePanel.prototype.saveCurrentAsPreset.call(panel);
        assert.equal(storage.userPresets.length, count);
        assert.match(panel.status, /Preset name/);
    }
});
