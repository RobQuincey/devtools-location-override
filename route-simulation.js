class RouteFileError extends Error {}

// Route Simulation Class
class RouteSimulation {
    constructor(tabId) {
        this.tabId = tabId;
        this.routeData = null;
        this.isPlaying = false;
        this.isPaused = false;
        this.currentIndex = 0;
        this.intervalId = null;
        this.startTime = null;
        this.pausedTime = 0;
        this.updateCurrentPointDisplay('-', '-', '-', '-', '-');
        this.updateProgress(0);
        this.bindRouteEvents();
        this.loadRouteAdvancedOptionsState();
    }

    bindRouteEvents() {
        // File upload
        document.getElementById('routeFile').addEventListener('change', (e) => {
            this.handleFileUpload(e.target.files[0]);
        });

        // Route controls
        document.getElementById('startRouteBtn').addEventListener('click', () => {
            this.startRoute();
        });

        document.getElementById('pauseRouteBtn').addEventListener('click', () => {
            this.pauseRoute();
        });

        document.getElementById('stopRouteBtn').addEventListener('click', () => {
            this.stopRoute();
        });

        // Randomize accuracy toggle
        document.getElementById('randomizeAccuracy').addEventListener('change', (e) => {
            this.toggleAccuracyRange(e.target.checked);
        });

        // Randomize speed toggle
        document.getElementById('randomizeSpeed').addEventListener('change', (e) => {
            this.toggleSpeedRange(e.target.checked);
        });

        // Randomize altitude toggle
        document.getElementById('randomizeAltitude').addEventListener('change', (e) => {
            this.toggleAltitudeRange(e.target.checked);
        });

        // Randomize altitude accuracy toggle
        document.getElementById('randomizeAltitudeAccuracy').addEventListener('change', (e) => {
            this.toggleAltitudeAccuracyRange(e.target.checked);
        });

        // Calculate bearing toggle
        document.getElementById('calculateBearing').addEventListener('change', (e) => {
            this.toggleBearingMode(e.target.checked);
        });

        // Route advanced options
        const routeAdvancedOptions = document.getElementById('routeAdvancedOptions');
        if (routeAdvancedOptions) {
            routeAdvancedOptions.addEventListener('toggle', () => {
                this.saveRouteAdvancedOptionsState(routeAdvancedOptions.open);
            });
        }
    }

    toggleAccuracyRange(show) {
        const rangeElement = document.getElementById('accuracyRange');
        if (show) {
            rangeElement.style.display = 'block';
        } else {
            rangeElement.style.display = 'none';
        }
    }

    toggleSpeedRange(show) {
        const rangeElement = document.getElementById('speedRange');
        if (show) {
            rangeElement.style.display = 'block';
        } else {
            rangeElement.style.display = 'none';
        }
    }

    toggleAltitudeRange(show) {
        const rangeElement = document.getElementById('altitudeRange');
        if (show) {
            rangeElement.style.display = 'block';
        } else {
            rangeElement.style.display = 'none';
        }
    }

    toggleAltitudeAccuracyRange(show) {
        const rangeElement = document.getElementById('altitudeAccuracyRange');
        if (show) {
            rangeElement.style.display = 'block';
        } else {
            rangeElement.style.display = 'none';
        }
    }

    toggleBearingMode(calculateMode) {
        const headingInput = document.getElementById('routeHeading');
        const headingLabel = headingInput.parentElement.querySelector('label');
        
        if (calculateMode) {
            headingInput.disabled = true;
            headingInput.placeholder = message('heading_auto_placeholder');
            if (headingLabel) {
                headingLabel.textContent = message('heading_auto_label');
            }
        } else {
            headingInput.disabled = false;
            headingInput.placeholder = '';
            if (headingLabel) {
                headingLabel.textContent = message('ui_heading_degrees');
            }
        }
    }

    getAccuracy() {
        const randomizeAccuracy = document.getElementById('randomizeAccuracy').checked;
        
        if (randomizeAccuracy) {
            const minAccuracy = parseInt(document.getElementById('minAccuracy').value) || 5;
            const maxAccuracy = parseInt(document.getElementById('maxAccuracy').value) || 20;
            
            // Ensure min is not greater than max
            const min = Math.min(minAccuracy, maxAccuracy);
            const max = Math.max(minAccuracy, maxAccuracy);
            
            // Generate random accuracy between min and max (inclusive)
            return Math.floor(Math.random() * (max - min + 1)) + min;
        } else {
            return parseInt(document.getElementById('defaultAccuracy').value) || 10;
        }
    }

    getSpeed() {
        const randomizeSpeed = document.getElementById('randomizeSpeed').checked;
        
        if (randomizeSpeed) {
            const minSpeed = parseFloat(document.getElementById('minSpeed').value) || 1.0;
            const maxSpeed = parseFloat(document.getElementById('maxSpeed').value) || 5.0;
            
            // Ensure min is not greater than max
            const min = Math.min(minSpeed, maxSpeed);
            const max = Math.max(minSpeed, maxSpeed);
            
            // Generate random speed between min and max, rounded to nearest integer
            return Math.round(Math.random() * (max - min) + min);
        } else {
            const routeSpeed = parseFloat(document.getElementById('routeSpeed').value);
            return routeSpeed || null;
        }
    }

    getAltitude() {
        const randomizeAltitude = document.getElementById('randomizeAltitude').checked;
        
        if (randomizeAltitude) {
            const minAltitude = parseFloat(document.getElementById('minAltitude').value) || 50;
            const maxAltitude = parseFloat(document.getElementById('maxAltitude').value) || 150;
            
            // Ensure min is not greater than max
            const min = Math.min(minAltitude, maxAltitude);
            const max = Math.max(minAltitude, maxAltitude);
            
            // Generate random altitude between min and max, rounded to nearest integer
            return Math.round(Math.random() * (max - min) + min);
        } else {
            const routeAltitude = parseFloat(document.getElementById('routeAltitude').value);
            return routeAltitude || null;
        }
    }

    getAltitudeAccuracy() {
        const randomizeAltitudeAccuracy = document.getElementById('randomizeAltitudeAccuracy').checked;
        
        if (randomizeAltitudeAccuracy) {
            const minAltitudeAccuracy = parseFloat(document.getElementById('minAltitudeAccuracy').value) || 5;
            const maxAltitudeAccuracy = parseFloat(document.getElementById('maxAltitudeAccuracy').value) || 25;
            
            // Ensure min is not greater than max
            const min = Math.min(minAltitudeAccuracy, maxAltitudeAccuracy);
            const max = Math.max(minAltitudeAccuracy, maxAltitudeAccuracy);
            
            // Generate random altitude accuracy between min and max, rounded to nearest integer
            return Math.round(Math.random() * (max - min) + min);
        } else {
            const routeAltitudeAccuracy = parseFloat(document.getElementById('routeAltitudeAccuracy').value);
            return routeAltitudeAccuracy || null;
        }
    }

    /**
     * Calculate the bearing (heading) from one coordinate to another using the haversine formula
     * @param {number} lat1 - Latitude of the first point in degrees
     * @param {number} lng1 - Longitude of the first point in degrees
     * @param {number} lat2 - Latitude of the second point in degrees
     * @param {number} lng2 - Longitude of the second point in degrees
     * @returns {number} - Bearing in degrees (0-360), where 0 is North
     */
    calculateBearing(lat1, lng1, lat2, lng2) {
        // Convert degrees to radians
        const φ1 = lat1 * Math.PI / 180;
        const φ2 = lat2 * Math.PI / 180;
        const Δλ = (lng2 - lng1) * Math.PI / 180;

        // Calculate bearing using haversine formula
        const y = Math.sin(Δλ) * Math.cos(φ2);
        const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);

        // Convert to degrees and normalize to 0-360
        let bearing = Math.atan2(y, x) * 180 / Math.PI;
        bearing = (bearing + 360) % 360;

        return Math.round(bearing);
    }

    getBearing(currentIndex = null) {
        const calculateBearing = document.getElementById('calculateBearing').checked;
        
        if (calculateBearing && this.routeData && currentIndex !== null) {
            // Calculate bearing to next point
            const nextIndex = currentIndex + 1;
            if (nextIndex < this.routeData.length) {
                const currentPoint = this.routeData[currentIndex];
                const nextPoint = this.routeData[nextIndex];
                
                return this.calculateBearing(
                    currentPoint.lat, 
                    currentPoint.lng, 
                    nextPoint.lat, 
                    nextPoint.lng
                );
            } else {
                // For the last point, return the same bearing as the previous segment
                if (currentIndex > 0) {
                    const prevPoint = this.routeData[currentIndex - 1];
                    const currentPoint = this.routeData[currentIndex];
                    
                    return this.calculateBearing(
                        prevPoint.lat, 
                        prevPoint.lng, 
                        currentPoint.lat, 
                        currentPoint.lng
                    );
                }
                // If only one point, return null
                return null;
            }
        } else {
            const routeHeading = parseFloat(document.getElementById('routeHeading').value);
            return routeHeading || null;
        }
    }

    async loadRouteAdvancedOptionsState() {
        try {
            const result = await chrome.storage.local.get(['routeAdvancedOptionsOpen']);
            const isOpen = result.routeAdvancedOptionsOpen;
            
            if (isOpen !== undefined) {
                const routeAdvancedOptions = document.getElementById('routeAdvancedOptions');
                if (routeAdvancedOptions) {
                    routeAdvancedOptions.open = isOpen;
                }
            }
        } catch (error) {
            console.error('Failed to load route advanced options state:', error);
        }
    }

    async saveRouteAdvancedOptionsState(isOpen) {
        try {
            await chrome.storage.local.set({ routeAdvancedOptionsOpen: isOpen });
        } catch (error) {
            console.error('Failed to save route advanced options state:', error);
        }
    }

    getRouteAdvancedOptions(currentIndex = null) {
        return {
            heading: this.getBearing(currentIndex),
            speed: this.getSpeed(),
            altitude: this.getAltitude(),
            altitudeAccuracy: this.getAltitudeAccuracy()
        };
    }

    async handleFileUpload(file) {
        if (!file) return;

        // Validate file size (max 5MB)
        const maxSize = 5 * 1024 * 1024; // 5MB
        if (file.size > maxSize) {
            this.showRouteStatus(message('file_too_large'), 'error');
            return;
        }

        // Validate file type
        const extension = file.name.split('.').pop().toLowerCase();
        const allowedTypes = ['kml', 'geojson', 'json', 'gpx'];
        if (!allowedTypes.includes(extension)) {
            this.showRouteStatus(message('file_unsupported'), 'error');
            return;
        }

        try {
            const text = await this.readFileAsText(file);
            
            // Validate file content is not empty
            if (!text.trim()) {
                throw new RouteFileError(message('file_empty'));
            }
            
            let routeData;
            switch (extension) {
                case 'kml':
                    routeData = parseKML(text);
                    break;
                case 'geojson':
                case 'json':
                    routeData = parseGeoJSON(text);
                    break;
                case 'gpx':
                    routeData = parseGPX(text);
                    break;
                default:
                    throw new RouteFileError(message('file_unsupported_short'));
            }

            if (!routeData || routeData.length === 0) {
                throw new RouteFileError(message('file_no_coordinates'));
            }

            // Limit number of points to prevent performance issues
            if (routeData.length > 10000) {
                this.showRouteStatus(message('route_truncated', String(routeData.length)), 'info');
                routeData = routeData.slice(0, 10000);
            }

            this.routeData = routeData;
            await this.displayFileInfo(file.name, routeData.length);

        } catch (error) {
            console.error('File parsing error:', error);
            this.showRouteStatus(error instanceof RouteFileError
                ? message('file_load_error', error.message)
                : message('file_load_unknown_error'), 'error');
            
            // Clear any previously loaded route data
            this.routeData = null;
            document.getElementById('fileInfo').style.display = 'none';
            document.getElementById('routeSettings').style.display = 'none';
            document.getElementById('routeProgress').style.display = 'none';
        }
    }

    readFileAsText(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = e => resolve(e.target.result);
            reader.onerror = reject;
            reader.readAsText(file);
        });
    }

    async displayFileInfo(fileName, pointCount) {
        this.setFileInfo('fileName', 'file_info_name', fileName);
        this.setFileInfo('pointCount', 'file_info_points', String(pointCount));
        
        // Calculate estimated duration
        const defaultInterval = parseFloat(document.getElementById('defaultInterval').value);
        const estimatedDuration = Math.round(pointCount * defaultInterval);
        this.setFileInfo('routeDuration', 'file_info_duration', message('route_duration', String(estimatedDuration)));
        
        document.getElementById('fileInfo').style.display = 'block';
        document.getElementById('routeSettings').style.display = 'block';
        
        // Immediately apply the first route point as override
        await this.applyInitialRouteOverride();
    }

    setFileInfo(id, key, value) {
        const marker = '__LOCALIZED_VALUE__';
        const parts = message(key, marker).split(marker);
        if (parts.length !== 2) {
            throw new Error(`Invalid localization value placeholder: ${key}`);
        }
        const before = document.createElement('strong');
        const after = document.createElement('strong');
        before.textContent = parts[0];
        after.textContent = parts[1];
        document.getElementById(id).replaceChildren(before, document.createTextNode(value), after);
    }

    async applyInitialRouteOverride() {
        if (!this.routeData || this.routeData.length === 0) return;
        
        try {
            const firstPoint = this.routeData[0];
            const accuracy = this.getAccuracy();
            const advancedOptions = this.getRouteAdvancedOptions(0); // Pass index 0 for first point
            
            const locationData = {
                enabled: true,
                latitude: firstPoint.lat,
                longitude: firstPoint.lng,
                accuracy: accuracy,
                altitude: advancedOptions.altitude !== null ? advancedOptions.altitude : firstPoint.altitude,
                altitudeAccuracy: advancedOptions.altitudeAccuracy !== null ? advancedOptions.altitudeAccuracy : (firstPoint.altitude ? accuracy : null),
                heading: advancedOptions.heading,
                speed: advancedOptions.speed
            };

            await chrome.tabs.sendMessage(this.tabId, {
                action: 'setLocationOverride',
                data: locationData
            });

            // Show initial position in UI
            this.updateCurrentPoint(firstPoint, 0);
            this.updateProgress(0); // Start at 0% since simulation hasn't started
            
            // Show progress section but don't enable buttons yet
            document.getElementById('routeProgress').style.display = 'block';
            
            this.showRouteStatus(message('route_loaded'), 'success');
            
        } catch (error) {
            console.error('Failed to apply initial route override:', error);
            this.showRouteStatus(message('route_initial_failed'), 'error');
        }
    }

    async startRoute() {
        if (!this.routeData || this.routeData.length === 0) {
            this.showRouteStatus(message('route_upload_first'), 'error');
            return;
        }

        if (this.isPlaying && !this.isPaused) {
            this.showRouteStatus(message('route_already_playing'), 'info');
            return;
        }

        this.isPlaying = true;
        this.isPaused = false;
        
        if (this.currentIndex === 0) {
            this.startTime = Date.now();
            this.pausedTime = 0;
            // Start from the first point since we want to simulate the entire route
            this.currentIndex = 0;
        } else {
            // Resuming from pause
            this.startTime += (Date.now() - this.pausedTime);
        }

        document.getElementById('startRouteBtn').disabled = true;
        document.getElementById('pauseRouteBtn').disabled = false;
        document.getElementById('stopRouteBtn').disabled = false;

        this.showRouteStatus(message('route_started'), 'success');
        
        // Start simulation immediately
        this.simulateRoute();
    }

    pauseRoute() {
        if (!this.isPlaying || this.isPaused) return;

        this.isPaused = true;
        this.pausedTime = Date.now();
        
        if (this.intervalId) {
            clearTimeout(this.intervalId);
            this.intervalId = null;
        }

        document.getElementById('startRouteBtn').disabled = false;
        document.getElementById('pauseRouteBtn').disabled = true;
        
        this.showRouteStatus(message('route_paused'), 'info');
    }

    stopRoute() {
        this.isPlaying = false;
        this.isPaused = false;
        this.currentIndex = 0;
        
        if (this.intervalId) {
            clearTimeout(this.intervalId);
            this.intervalId = null;
        }

        document.getElementById('startRouteBtn').disabled = false;
        document.getElementById('pauseRouteBtn').disabled = true;
        document.getElementById('stopRouteBtn').disabled = true;
        
        // Reset to starting position
        if (this.routeData && this.routeData.length > 0) {
            this.updateCurrentPoint(this.routeData[0], 0);
            this.updateProgress(0);
            this.showRouteStatus(message('route_reset'), 'info');
            
            // Reapply the initial override to return to starting position
            this.applyInitialRouteOverride();
        } else {
            this.updateProgress(0);
            this.showRouteStatus(message('route_stopped'), 'info');
            
            // Clear any active override if no route data
            try {
                chrome.tabs.sendMessage(this.tabId, {
                    action: 'clearLocationOverride'
                });
            } catch (error) {
                console.error('Failed to clear override:', error);
            }
        }
    }

    completeRoute() {
        // Similar to stopRoute but stays at final position instead of returning to start
        this.isPlaying = false;
        this.isPaused = false;
        this.currentIndex = 0; // Reset for next run
        
        if (this.intervalId) {
            clearTimeout(this.intervalId);
            this.intervalId = null;
        }

        document.getElementById('startRouteBtn').disabled = false;
        document.getElementById('pauseRouteBtn').disabled = true;
        document.getElementById('stopRouteBtn').disabled = true;
        
        // Stay at final position (don't reset progress or location)
        this.showRouteStatus(message('route_completed'), 'success');
        
        // Note: We intentionally don't reset to starting position or clear override
        // The user stays at the final destination point
    }

    async simulateRoute() {
        if (!this.isPlaying || this.isPaused || this.currentIndex >= this.routeData.length) {
            if (this.currentIndex >= this.routeData.length) {
                this.showRouteStatus(message('route_simulation_completed'), 'success');
                this.completeRoute();
            }
            return;
        }

        const point = this.routeData[this.currentIndex];
        const playbackSpeed = parseFloat(document.getElementById('playbackSpeed').value);
        const defaultInterval = parseFloat(document.getElementById('defaultInterval').value) * 1000; // Convert to ms
        const accuracy = this.getAccuracy();
        const advancedOptions = this.getRouteAdvancedOptions(this.currentIndex); // Pass current index

        // Create location override data
        const locationData = {
            enabled: true,
            latitude: point.lat,
            longitude: point.lng,
            accuracy: accuracy,
            altitude: advancedOptions.altitude !== null ? advancedOptions.altitude : point.altitude,
            altitudeAccuracy: advancedOptions.altitudeAccuracy !== null ? advancedOptions.altitudeAccuracy : (point.altitude ? accuracy : null),
            heading: advancedOptions.heading,
            speed: advancedOptions.speed
        };

        try {
            // Apply the location override
            await chrome.tabs.sendMessage(this.tabId, {
                action: 'setLocationOverride',
                data: locationData
            });

            // Update UI
            this.updateCurrentPoint(point, this.currentIndex);
            this.updateProgress((this.currentIndex + 1) / this.routeData.length * 100);

            this.currentIndex++;

            // Calculate next interval
            let nextInterval = defaultInterval / playbackSpeed;
            
            // If we have timestamps, try to use them
            if (point.timestamp && this.currentIndex < this.routeData.length) {
                const nextPoint = this.routeData[this.currentIndex];
                if (nextPoint.timestamp) {
                    const currentTime = new Date(point.timestamp).getTime();
                    const nextTime = new Date(nextPoint.timestamp).getTime();
                    const realInterval = nextTime - currentTime;
                    
                    if (realInterval > 0 && realInterval < 60000) { // Max 1 minute between points
                        nextInterval = realInterval / playbackSpeed;
                    }
                }
            }

            // Schedule next point
            this.intervalId = setTimeout(() => {
                this.simulateRoute();
            }, Math.max(100, nextInterval)); // Minimum 100ms interval

        } catch (error) {
            console.error('Failed to apply location override:', error);
            this.showRouteStatus(message('route_override_error'), 'error');
        }
    }

    updateCurrentPoint(point, index) {
        this.updateCurrentPointDisplay(
            point.lat.toFixed(6),
            point.lng.toFixed(6),
            String(index + 1),
            String(this.routeData.length),
            String(point.timestamp || message('not_available'))
        );
    }

    updateCurrentPointDisplay(lat, lng, step, total, time) {
        document.getElementById('currentLatLine').textContent = message('progress_latitude', lat);
        document.getElementById('currentLngLine').textContent = message('progress_longitude', lng);
        document.getElementById('currentStepLine').textContent = message('progress_step', [step, total]);
        document.getElementById('currentTimeLine').textContent = message('progress_time', time);
    }

    updateProgress(percentage) {
        document.getElementById('progressFill').style.width = `${percentage}%`;
        document.getElementById('progressText').textContent = message('progress_percent', String(Math.round(percentage)));
    }

    showRouteStatus(message, type = 'info') {
        const statusDiv = document.getElementById('routeStatus');
        statusDiv.textContent = message;
        statusDiv.className = `status ${type}`;
        
        // Auto-hide after 3 seconds for non-error messages
        // if (type !== 'error') {
        //     setTimeout(() => {
        //         statusDiv.textContent = '';
        //         statusDiv.className = 'status';
        //     }, 3000);
        // }
    }
}

