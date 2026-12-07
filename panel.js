// DevTools Panel JavaScript
class LocationOverridePanel {
    constructor() {
        this.tabId = chrome.devtools.inspectedWindow.tabId;
        this.routeSimulation = new RouteSimulation(this.tabId);
        this.init();
    }

    init() {
        this.bindEvents();
        this.loadSettings();
        this.loadPresets();
        this.loadAdvancedOptionsState();
        this.loadUIPreferences();
        this.updateUI();
    }

    bindEvents() {
        // Tab switching
        document.querySelectorAll('.tab-button').forEach(button => {
            button.addEventListener('click', (e) => {
                this.switchTab(e.target.dataset.tab);
            });
        });

        // Toggle override
        document.getElementById('enableOverride').addEventListener('change', (e) => {
            this.toggleOverride(e.target.checked);
        });

        // Input changes
        ['latitude', 'longitude', 'accuracy', 'heading', 'speed', 'altitude', 'altitudeAccuracy'].forEach(id => {
            document.getElementById(id).addEventListener('input', () => {
                this.validateInputs();
            });
        });

        // Preset management
        this.bindPresetEvents();

        // Advanced options
        this.bindAdvancedOptionsEvents();

        // Action buttons
        document.getElementById('applyBtn').addEventListener('click', () => {
            this.applyOverride();
        });

        document.getElementById('clearBtn').addEventListener('click', () => {
            this.clearOverride();
        });

        // Compact UI toggle
        document.getElementById('compactModeToggle').addEventListener('change', (e) => {
            this.setCompactMode(e.target.checked);
        });
    }

    async loadUIPreferences() {
        try {
            const result = await chrome.storage.local.get(['uiCompactMode']);
            const isCompact = result.uiCompactMode ?? true; // default true only when undefined/null
            document.getElementById('compactModeToggle').checked = isCompact;
            document.body.classList.toggle('compact-mode', isCompact);
        } catch (error) {
            console.error('Failed to load UI preferences:', error);
        }
    }

    async setCompactMode(isCompact) {
        document.body.classList.toggle('compact-mode', isCompact);
        try {
            await chrome.storage.local.set({ uiCompactMode: isCompact });
        } catch (error) {
            console.error('Failed to save UI preferences:', error);
        }
    }

    bindPresetEvents() {
        // Save preset button
        document.getElementById('savePresetBtn').addEventListener('click', () => {
            this.saveCurrentAsPreset();
        });

        // Cancel preset button
        document.getElementById('cancelPresetBtn').addEventListener('click', () => {
            this.hidePresetControls();
        });

        // Clear all presets link
        document.getElementById('clearPresetsLink').addEventListener('click', (e) => {
            e.preventDefault();
            this.clearAllPresets();
        });

        // Preset name input - enable/disable save button based on content
        document.getElementById('presetName').addEventListener('input', (e) => {
            const saveBtn = document.getElementById('savePresetBtn');
            saveBtn.disabled = !e.target.value.trim();
        });

        // Enable save button when Enter is pressed in preset name input
        document.getElementById('presetName').addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && e.target.value.trim()) {
                this.saveCurrentAsPreset();
            } else if (e.key === 'Escape') {
                this.hidePresetControls();
            }
        });
    }

    bindAdvancedOptionsEvents() {
        const advancedOptions = document.getElementById('advancedOptions');
        
        // Save the state when toggled
        advancedOptions.addEventListener('toggle', () => {
            this.saveAdvancedOptionsState(advancedOptions.open);
        });
    }

    async loadAdvancedOptionsState() {
        try {
            const result = await chrome.storage.local.get(['advancedOptionsOpen']);
            const isOpen = result.advancedOptionsOpen;
            
            if (isOpen !== undefined) {
                const advancedOptions = document.getElementById('advancedOptions');
                advancedOptions.open = isOpen;
            }
        } catch (error) {
            console.error('Failed to load advanced options state:', error);
        }
    }

    async saveAdvancedOptionsState(isOpen) {
        try {
            await chrome.storage.local.set({ advancedOptionsOpen: isOpen });
        } catch (error) {
            console.error('Failed to save advanced options state:', error);
        }
    }

    async loadPresets() {
        try {
            const result = await chrome.storage.local.get(['userPresets']);
            const presets = result.userPresets || [];
            this.displayPresets(presets);
        } catch (error) {
            console.error('Failed to load presets:', error);
        }
    }

    displayPresets(presets) {
        const container = document.getElementById('presetButtons');
        container.innerHTML = '';

        // Add existing presets
        presets.forEach((preset, index) => {
            const button = document.createElement('button');
            button.className = 'preset-btn';
            
            // Sanitize preset name to prevent XSS
            const safeName = this.sanitizeText(preset.name);
            button.innerHTML = `
                📍 ${safeName}
                <span class="delete-preset">✕</span>
            `;
            
            // Load preset on button click (but not on delete button)
            button.addEventListener('click', (e) => {
                if (!e.target.classList.contains('delete-preset')) {
                    this.loadPreset(preset);
                }
            });

            // Delete preset on X click
            button.querySelector('.delete-preset').addEventListener('click', (e) => {
                e.stopPropagation();
                this.deletePreset(index);
            });

            container.appendChild(button);
        });

        // Add "Add preset" button
        const addButton = document.createElement('button');
        addButton.className = 'preset-btn add-preset';
        addButton.textContent = message('add_preset');
        addButton.addEventListener('click', () => {
            this.showPresetControls();
        });
        container.appendChild(addButton);
    }

    /**
     * Sanitize text content to prevent XSS attacks
     * @param {string} text - Text to sanitize
     * @returns {string} - Sanitized text
     */
    sanitizeText(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    loadPreset(preset) {
        document.getElementById('latitude').value = preset.latitude;
        document.getElementById('longitude').value = preset.longitude;
        document.getElementById('accuracy').value = preset.accuracy;
        document.getElementById('heading').value = preset.heading || '';
        document.getElementById('speed').value = preset.speed || '';
        document.getElementById('altitude').value = preset.altitude || '';
        document.getElementById('altitudeAccuracy').value = preset.altitudeAccuracy || '';

        this.validateInputs();
        this.showStatus(message('preset_loaded', preset.name), 'info');
    }

    showPresetControls() {
        const presetManagement = document.getElementById('presetManagement');
        const presetNameInput = document.getElementById('presetName');
        const saveBtn = document.getElementById('savePresetBtn');
        
        presetManagement.style.display = 'block';
        presetNameInput.value = '';
        presetNameInput.focus();
        saveBtn.disabled = true;
    }

    hidePresetControls() {
        const presetManagement = document.getElementById('presetManagement');
        const presetNameInput = document.getElementById('presetName');
        const saveBtn = document.getElementById('savePresetBtn');
        
        presetManagement.style.display = 'none';
        presetNameInput.value = '';
        saveBtn.disabled = true;
    }

    async saveCurrentAsPreset() {
        const presetName = document.getElementById('presetName').value.trim();
        if (!presetName) {
            this.showStatus(message('preset_name_required'), 'error');
            return;
        }

        // Validate preset name length and characters
        if (presetName.length > 30) {
            this.showStatus(message('preset_name_too_long'), 'error');
            return;
        }

        if (!/^[\p{L}\p{M}\p{N}\s_\-\u200C\u200D]+$/u.test(presetName)) {
            this.showStatus(message('preset_name_invalid'), 'error');
            return;
        }

        if (!this.validateInputs()) {
            this.showStatus(message('preset_validation_error'), 'error');
            return;
        }

        const preset = {
            name: presetName,
            latitude: parseFloat(document.getElementById('latitude').value),
            longitude: parseFloat(document.getElementById('longitude').value),
            accuracy: parseInt(document.getElementById('accuracy').value),
            heading: parseFloat(document.getElementById('heading').value) || null,
            speed: parseFloat(document.getElementById('speed').value) || null,
            altitude: parseFloat(document.getElementById('altitude').value) || null,
            altitudeAccuracy: parseFloat(document.getElementById('altitudeAccuracy').value) || null,
            createdAt: new Date().toISOString()
        };

        try {
            const result = await chrome.storage.local.get(['userPresets']);
            const presets = result.userPresets || [];
            
            // Limit number of presets to prevent storage abuse
            if (presets.length >= 20) {
                this.showStatus(message('preset_limit'), 'error');
                return;
            }
            
            // Check for duplicate names
            const existingIndex = presets.findIndex(p => p.name === presetName);
            if (existingIndex !== -1) {
                if (!confirm(message('preset_replace_confirm', presetName))) {
                    return;
                }
                presets[existingIndex] = preset;
            } else {
                presets.push(preset);
            }

            await chrome.storage.local.set({ userPresets: presets });
            
            // Hide controls and reload presets
            this.hidePresetControls();
            
            this.displayPresets(presets);
            this.showStatus(message('preset_saved', presetName), 'success');
            
        } catch (error) {
            console.error('Failed to save preset:', error);
            this.showStatus(message('preset_save_failed'), 'error');
        }
    }

    async deletePreset(index) {
        try {
            const result = await chrome.storage.local.get(['userPresets']);
            const presets = result.userPresets || [];
            
            if (index >= 0 && index < presets.length) {
                const presetName = presets[index].name;
                
                if (confirm(message('preset_delete_confirm', presetName))) {
                    presets.splice(index, 1);
                    await chrome.storage.local.set({ userPresets: presets });
                    
                    this.displayPresets(presets);
                    this.showStatus(message('preset_deleted', presetName), 'info');
                }
            }
        } catch (error) {
            console.error('Failed to delete preset:', error);
            this.showStatus(message('preset_delete_failed'), 'error');
        }
    }

    async clearAllPresets() {
        if (confirm(message('presets_clear_confirm'))) {
            try {
                await chrome.storage.local.set({ userPresets: [] });
                this.displayPresets([]);
                this.showStatus(message('presets_cleared'), 'info');
            } catch (error) {
                console.error('Failed to clear presets:', error);
                this.showStatus(message('presets_clear_failed'), 'error');
            }
        }
    }

    switchTab(tabName) {
        // Update tab buttons
        document.querySelectorAll('.tab-button').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');

        // Update tab content
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.remove('active');
        });
        document.getElementById(`${tabName}-tab`).classList.add('active');
    }

    async loadSettings() {
        try {
            const result = await chrome.storage.local.get(['locationOverride']);
            const settings = result.locationOverride;
            
            if (settings) {
                document.getElementById('enableOverride').checked = settings.enabled || false;
                document.getElementById('latitude').value = settings.latitude || 37.7749;
                document.getElementById('longitude').value = settings.longitude || -122.4194;
                document.getElementById('accuracy').value = settings.accuracy || 10;
                document.getElementById('heading').value = settings.heading || null;
                document.getElementById('speed').value = settings.speed || null;
                document.getElementById('altitude').value = settings.altitude || null;
                document.getElementById('altitudeAccuracy').value = settings.altitudeAccuracy || null;

                this.updateUI();
                this.updateCurrentLocation();
            }
        } catch (error) {
            console.error('Failed to load settings:', error);
        }
    }

    async saveSettings() {
        const settings = {
            enabled: document.getElementById('enableOverride').checked,
            latitude: parseFloat(document.getElementById('latitude').value) || 0,
            longitude: parseFloat(document.getElementById('longitude').value) || 0,
            accuracy: parseInt(document.getElementById('accuracy').value) || 10,
            heading: parseFloat(document.getElementById('heading').value) || null,
            speed: parseFloat(document.getElementById('speed').value) || null,
            altitude: parseFloat(document.getElementById('altitude').value) || null,
            altitudeAccuracy: parseFloat(document.getElementById('altitudeAccuracy').value) || null
        };

        try {
            await chrome.storage.local.set({ locationOverride: settings });
        } catch (error) {
            console.error('Failed to save settings:', error);
        }
    }

    toggleOverride(enabled, skipClear = false) {
        document.getElementById('locationInputs').classList.toggle('enabled', enabled);
        this.saveSettings();
        this.updateCurrentLocation();
        
        if (enabled) {
            this.showStatus(message('override_enabled'), 'info');
        } else {
            this.showStatus(message('override_disabled'), 'info');
            if (!skipClear) {
                this.clearOverride();
            }
        }
    }

    validateInputs() {
        const lat = parseFloat(document.getElementById('latitude').value);
        const lng = parseFloat(document.getElementById('longitude').value);
        const acc = parseInt(document.getElementById('accuracy').value);
        const heading = parseFloat(document.getElementById('heading').value) || null;
        const speed = parseFloat(document.getElementById('speed').value) || null;
        const altitude = parseFloat(document.getElementById('altitude').value) || null;
        const altitudeAccuracy = parseFloat(document.getElementById('altitudeAccuracy').value) || null;

        let isValid = true;
        let errors = [];

        if (isNaN(lat) || lat < -90 || lat > 90) {
            errors.push(message('latitude_invalid'));
            isValid = false;
        }
        if (isNaN(lng) || lng < -180 || lng > 180) {
            errors.push(message('longitude_invalid'));
            isValid = false;
        }
        if (isNaN(acc) || acc < 1) {
            errors.push(message('accuracy_invalid'));
            isValid = false;
        }
        if (heading !== null && (isNaN(heading) || heading < 0 || heading > 360)) {
            errors.push(message('heading_invalid'));
            isValid = false;
        }
        if (speed !== null && (isNaN(speed) || speed < 0)) {
            errors.push(message('speed_invalid'));
            isValid = false;
        }
        if (altitude !== null && (isNaN(altitude))) {
            errors.push(message('altitude_invalid'));
            isValid = false;
        }
        if (altitudeAccuracy !== null && (isNaN(altitudeAccuracy) || altitudeAccuracy < 0)) {
            errors.push(message('altitude_accuracy_invalid'));
            isValid = false;
        }

        const applyBtn = document.getElementById('applyBtn');
        applyBtn.disabled = !isValid;

        if (!isValid && errors.length > 0) {
            this.showStatus(errors[0], 'error');
        }

        return isValid;
    }

    async applyOverride() {
        if (!this.validateInputs()) {
            return;
        }

        const enabled = document.getElementById('enableOverride').checked;
        if (!enabled) {
            this.showStatus(message('override_enable_first'), 'error');
            return;
        }

        const settings = {
            enabled: true,
            latitude: parseFloat(document.getElementById('latitude').value),
            longitude: parseFloat(document.getElementById('longitude').value),
            accuracy: parseInt(document.getElementById('accuracy').value),
            heading: parseFloat(document.getElementById('heading').value) || null,
            speed: parseFloat(document.getElementById('speed').value) || null,
            altitude: parseFloat(document.getElementById('altitude').value) || null,
            altitudeAccuracy: parseFloat(document.getElementById('altitudeAccuracy').value) || null
        };

        try {
            // Save settings
            await this.saveSettings();

            // Send message to content script to apply override
            await chrome.tabs.sendMessage(this.tabId, {
                action: 'setLocationOverride',
                data: settings
            });

            this.showStatus(message('override_applied'), 'success');
            this.updateCurrentLocation();
        } catch (error) {
            console.error('Failed to apply override:', error);
            this.showStatus(message('override_apply_failed'), 'error');
        }
    }

    async clearOverride() {
        try {
            // Clear from storage
            const currentSettings = await chrome.storage.local.get(['locationOverride']);
            if (currentSettings.locationOverride) {
                currentSettings.locationOverride.enabled = false;
                await chrome.storage.local.set({ locationOverride: currentSettings.locationOverride });
            }

            // Send message to content script to clear override
            await chrome.tabs.sendMessage(this.tabId, {
                action: 'clearLocationOverride'
            });

            document.getElementById('enableOverride').checked = false;
            this.toggleOverride(false, true); // Pass skipClear=true to prevent recursion
            this.showStatus(message('override_cleared'), 'info');
            this.updateCurrentLocation();
        } catch (error) {
            console.error('Failed to clear override:', error);
            this.showStatus(message('override_clear_failed'), 'error');
        }
    }

    updateUI() {
        const enabled = document.getElementById('enableOverride').checked;
        document.getElementById('locationInputs').classList.toggle('enabled', enabled);
    }

    updateCurrentLocation() {
        const enabled = document.getElementById('enableOverride').checked;
        const currentLocationDiv = document.getElementById('currentLocation');
        
        if (enabled) {
            const lat = parseFloat(document.getElementById('latitude').value) || 0;
            const lng = parseFloat(document.getElementById('longitude').value) || 0;
            const acc = parseInt(document.getElementById('accuracy').value) || 0;
            const heading = parseFloat(document.getElementById('heading').value) || null;
            const speed = parseFloat(document.getElementById('speed').value) || null;
            const altitude = parseFloat(document.getElementById('altitude').value) || null;
            const altitudeAccuracy = parseFloat(document.getElementById('altitudeAccuracy').value) || null;

            // Create safe display text
            const overrideInfo = document.createElement('div');
            const headingElement = document.createElement('p');
            const headingText = document.createElement('strong');
            headingText.textContent = message('override_active');
            headingElement.appendChild(headingText);
            overrideInfo.appendChild(headingElement);
            
            const unavailable = message('not_available');
            const details = [
                message('detail_latitude', lat.toFixed(6)),
                message('detail_longitude', lng.toFixed(6)),
                message('detail_accuracy', String(acc)),
                message('detail_heading', heading !== null ? message('value_degrees', String(heading)) : unavailable),
                message('detail_speed', speed !== null ? message('value_speed', String(speed)) : unavailable),
                message('detail_altitude', altitude !== null ? message('value_metres', String(altitude)) : unavailable),
                message('detail_altitude_accuracy', altitudeAccuracy !== null ? message('value_metres', String(altitudeAccuracy)) : unavailable)
            ];

            details.forEach(detail => {
                const p = document.createElement('p');
                p.textContent = detail;
                overrideInfo.appendChild(p);
            });

            currentLocationDiv.innerHTML = '';
            currentLocationDiv.appendChild(overrideInfo);
        } else {
            const paragraph = document.createElement('p');
            paragraph.textContent = message('ui_no_override_active');
            currentLocationDiv.replaceChildren(paragraph);
        }
    }

    showStatus(message, type = 'info') {
        const statusDiv = document.getElementById('status');
        statusDiv.textContent = message;
        statusDiv.className = `status ${type}`;
        
        // Auto-hide after 3 seconds for non-error messages
        if (type !== 'error') {
            setTimeout(() => {
                statusDiv.textContent = '';
                statusDiv.className = 'status';
            }, 3000);
        }
    }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    localizeDocument();
    new LocationOverridePanel();
});
