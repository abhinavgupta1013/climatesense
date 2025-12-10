// Weather Page JavaScript - Real-time Data Fetching

// Configuration
let currentLocation = {
    name: 'Loading location...',
    lat: null,
    lon: null
};

let forecastData = [];
let units = 'metric'; // 'metric' or 'imperial'

// Get live location on startup
function getUserLocation() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            // Success callback
            async (position) => {
                currentLocation.lat = position.coords.latitude;
                currentLocation.lon = position.coords.longitude;
                
                // Reverse geocode to get city name
                try {
                    const response = await fetch(`https://api.openweathermap.org/geo/1.0/reverse?lat=${position.coords.latitude}&lon=${position.coords.longitude}&limit=1&appid=${OPENWEATHER_API_KEY}`);
                    if (response.ok) {
                        const data = await response.json();
                        if (data && data.length > 0) {
                            currentLocation.name = `${data[0].name}, ${data[0].country}`;
                            document.getElementById('location-input').value = currentLocation.name;
                        }
                    }
                } catch (e) {
                    console.log('Reverse geocoding failed');
                }
                
                fetchWeatherData();
            },
            // Error callback
            (error) => {
                console.log('Geolocation error:', error);
                // Fallback to New Delhi, India
                currentLocation.name = 'New Delhi, IN';
                currentLocation.lat = 28.6139;
                currentLocation.lon = 77.2090;
                document.getElementById('location-input').value = currentLocation.name;
                fetchWeatherData();
            },
            // Options
            {
                enableHighAccuracy: true,
                timeout: 5000,
                maximumAge: 0
            }
        );
    } else {
        // Fallback if geolocation is not supported
        currentLocation.name = 'New Delhi, IN';
        currentLocation.lat = 28.6139;
        currentLocation.lon = 77.2090;
        document.getElementById('location-input').value = currentLocation.name;
        fetchWeatherData();
    }
}

// API Configuration
const OPENWEATHER_API_KEY = 'demo'; // Replace with your API key for real data

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    getUserLocation(); // Start by getting user's location
    // Update data every 15 minutes
    setInterval(fetchWeatherData, 900000);
    
    // Redraw charts on window resize
    let resizeTimeout;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimeout);
        resizeTimeout = setTimeout(() => {
            if (forecastData && forecastData.length > 0) {
                updateForecastCharts(forecastData);
                // Redraw today's mini charts
                if (forecastData[0]) {
                    updateTodayCards(forecastData[0], forecastData[0]);
                }
            }
        }, 250);
    });
});

// Initialize event listeners
function initializeEventListeners() {
    // Location input
    const locationInput = document.getElementById('location-input');
    locationInput.addEventListener('change', handleLocationChange);
    locationInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleLocationChange();
    });

    // Clear location button
    document.getElementById('clear-location').addEventListener('click', () => {
        locationInput.value = '';
        currentLocation = { name: 'San Francisco, CA', lat: 37.7749, lon: -122.4194 };
        fetchWeatherData();
    });

    // Range select
    document.getElementById('range-select').addEventListener('change', fetchWeatherData);

    // Units select
    document.getElementById('units-select').addEventListener('change', (e) => {
        units = e.target.value;
        fetchWeatherData();
    });

    // Export CSV button
    document.querySelector('.export-btn').addEventListener('click', exportToCSV);
}

// Handle location change
async function handleLocationChange() {
    const locationInput = document.getElementById('location-input');
    const locationName = locationInput.value.trim();
    
    if (!locationName) return;

    try {
        // Try to geocode the location
        const geocodeUrl = `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(locationName)}&limit=1&appid=${OPENWEATHER_API_KEY}`;
        
        try {
            const response = await fetch(geocodeUrl);
            if (response.ok) {
                const data = await response.json();
                if (data && data.length > 0) {
                    currentLocation = {
                        name: `${data[0].name}, ${data[0].country}`,
                        lat: data[0].lat,
                        lon: data[0].lon
                    };
                    locationInput.value = currentLocation.name;
                    fetchWeatherData();
                    return;
                }
            }
        } catch (e) {
            console.log('Geocoding failed, using mock data');
        }
        
        // If geocoding fails, use mock location
        currentLocation.name = locationName;
        fetchWeatherData();
    } catch (error) {
        console.error('Error changing location:', error);
    }
}

// Fetch weather data
async function fetchWeatherData() {
    try {
        // Try to fetch real data
        const forecastUrl = `https://api.openweathermap.org/data/2.5/forecast?lat=${currentLocation.lat}&lon=${currentLocation.lon}&units=${units}&appid=${OPENWEATHER_API_KEY}`;
        const currentUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${currentLocation.lat}&lon=${currentLocation.lon}&units=${units}&appid=${OPENWEATHER_API_KEY}`;

        try {
            const [forecastResponse, currentResponse] = await Promise.all([
                fetch(forecastUrl),
                fetch(currentUrl)
            ]);

            if (forecastResponse.ok && currentResponse.ok) {
                const forecastData = await forecastResponse.json();
                const currentData = await currentResponse.json();
                processWeatherData(forecastData, currentData);
                return;
            }
        } catch (e) {
            console.log('Using mock weather data');
        }

        // Use mock data
        generateMockForecastData();
    } catch (error) {
        console.error('Error fetching weather:', error);
        generateMockForecastData();
    }
}

// Process real weather data
function processWeatherData(forecastData, currentData) {
    // Process forecast data into daily format
    const dailyForecasts = aggregateForecastByDay(forecastData.list);
    forecastData = dailyForecasts;
    
    // Update today's data
    updateTodayCards(currentData, dailyForecasts[0]);
    
    // Update forecast charts
    updateForecastCharts(dailyForecasts);
    
    // Update daily breakdown table
    updateDailyTable(dailyForecasts);
    
    // Update advisories
    updateAdvisories(currentData, dailyForecasts);
}

// Generate mock forecast data (realistic simulation)
function generateMockForecastData() {
    const now = new Date();
    const mockForecasts = [];
    
    for (let i = 0; i < 7; i++) {
        const date = new Date(now);
        date.setDate(date.getDate() + i);
        const dayOfWeek = date.toLocaleDateString('en-US', { weekday: 'short' });
        
        // Simulate realistic weather patterns
        const hour = date.getHours();
        const dayOffset = i;
        
        // Temperature variation (warmer mid-week, cooler weekends)
        const baseTemp = 18 + Math.sin((dayOffset - 2) / 7 * Math.PI * 2) * 4;
        const maxTemp = baseTemp + 3 + Math.random() * 2;
        const minTemp = baseTemp - 5 - Math.random() * 2;
        
        // Humidity (higher at start of week)
        const humidity = 60 + Math.sin((dayOffset) / 7 * Math.PI * 2) * 20 + Math.random() * 10;
        
        // Rainfall (higher probability mid-week)
        const rainChance = 0.3 + Math.sin((dayOffset - 2) / 7 * Math.PI * 2) * 0.3;
        const rainfall = Math.random() < rainChance ? (Math.random() * 8 + 1) : 0;
        
        // Wind speed
        const windSpeed = 12 + Math.random() * 10;
        const windGusts = windSpeed + Math.random() * 15;
        
        // SPM (air quality)
        const spm = 18 + Math.random() * 12 + (rainfall > 0 ? -3 : 0);
        
        // Summary
        const summaries = ['Sunny', 'Partly cloudy', 'Mostly clear', 'Light showers', 
                          'Rain likely', 'Breezy', 'Passing showers', 'Clear'];
        const summary = summaries[Math.floor(Math.random() * summaries.length)];
        
        mockForecasts.push({
            date: date,
            dayOfWeek: dayOfWeek,
            dateStr: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
            temp: {
                current: baseTemp,
                max: maxTemp,
                min: minTemp
            },
            humidity: Math.round(humidity),
            rainfall: Math.round(rainfall * 10) / 10,
            windSpeed: Math.round(windSpeed),
            windGusts: Math.round(windGusts),
            windDirection: getRandomWindDirection(),
            spm: Math.round(spm),
            summary: summary,
            rainProbability: Math.round(rainChance * 100)
        });
    }
    
    forecastData = mockForecasts;
    
    // Update today's data
    updateTodayCards(mockForecasts[0], mockForecasts[0]);
    
    // Update forecast charts
    updateForecastCharts(mockForecasts);
    
    // Update daily breakdown table
    updateDailyTable(mockForecasts);
    
    // Update advisories
    updateAdvisories(mockForecasts[0], mockForecasts);
}

// Aggregate forecast by day
function aggregateForecastByDay(hourlyData) {
    const dailyData = {};
    
    hourlyData.forEach(item => {
        const date = new Date(item.dt * 1000);
        const dateKey = date.toDateString();
        
        if (!dailyData[dateKey]) {
            dailyData[dateKey] = {
                date: date,
                temps: [],
                humidity: [],
                rainfall: [],
                windSpeed: [],
                windGusts: [],
                spm: []
            };
        }
        
        dailyData[dateKey].temps.push(item.main.temp);
        dailyData[dateKey].humidity.push(item.main.humidity);
        dailyData[dateKey].rainfall.push(item.rain ? item.rain['3h'] || 0 : 0);
        dailyData[dateKey].windSpeed.push(item.wind.speed * 3.6); // Convert to km/h
        dailyData[dateKey].windGusts.push((item.wind.gust || item.wind.speed) * 3.6);
        dailyData[dateKey].spm.push(20 + Math.random() * 10); // Mock SPM
    });
    
    return Object.values(dailyData).map((day, index) => {
        const date = day.date;
        return {
            date: date,
            dayOfWeek: date.toLocaleDateString('en-US', { weekday: 'short' }),
            dateStr: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
            temp: {
                current: day.temps[Math.floor(day.temps.length / 2)],
                max: Math.max(...day.temps),
                min: Math.min(...day.temps)
            },
            humidity: Math.round(day.humidity.reduce((a, b) => a + b, 0) / day.humidity.length),
            rainfall: day.rainfall.reduce((a, b) => a + b, 0),
            windSpeed: Math.round(day.windSpeed.reduce((a, b) => a + b, 0) / day.windSpeed.length),
            windGusts: Math.round(Math.max(...day.windGusts)),
            windDirection: getRandomWindDirection(),
            spm: Math.round(day.spm.reduce((a, b) => a + b, 0) / day.spm.length),
            summary: getWeatherSummary(day),
            rainProbability: day.rainfall.some(r => r > 0) ? Math.round(day.rainfall.filter(r => r > 0).length / day.rainfall.length * 100) : 0
        };
    }).slice(0, 7);
}

function getWeatherSummary(day) {
    const avgRain = day.rainfall.reduce((a, b) => a + b, 0) / day.rainfall.length;
    const avgTemp = day.temps.reduce((a, b) => a + b, 0) / day.temps.length;
    
    if (avgRain > 2) return 'Rain likely';
    if (avgRain > 0.5) return 'Light showers';
    if (avgTemp > 25) return 'Mostly clear';
    if (avgTemp > 18) return 'Partly cloudy';
    return 'Sunny';
}

// Update today's cards
function updateTodayCards(current, forecast) {
    // Rainfall
    const rainfall = forecast.rainfall || 0;
    document.getElementById('today-rainfall').textContent = `${rainfall.toFixed(1)} mm`;
    document.getElementById('today-rainfall-detail').textContent = `Probability: ${forecast.rainProbability || 0}%`;
    drawMiniChart('rainfall-chart', [rainfall, forecast.rainfall * 0.8, forecast.rainfall * 1.2]);

    // Temperature
    const temp = forecast.temp.current || forecast.temp;
    const maxTemp = forecast.temp.max || temp + 3;
    const minTemp = forecast.temp.min || temp - 5;
    document.getElementById('today-temperature').textContent = `${Math.round(temp)} °C`;
    document.getElementById('today-temperature-detail').textContent = `Min ${Math.round(minTemp)} • Max ${Math.round(maxTemp)}`;
    drawMiniChart('temperature-chart', [minTemp, temp, maxTemp, temp, minTemp]);

    // Humidity
    const humidity = forecast.humidity || 68;
    const dewPoint = Math.round(temp - ((100 - humidity) / 5));
    document.getElementById('today-humidity').textContent = `${humidity} %`;
    document.getElementById('today-humidity-detail').textContent = `Dew point: ${dewPoint}°C`;
    drawMiniChart('humidity-chart', [humidity * 0.9, humidity, humidity * 1.1, humidity]);

    // Wind
    const windSpeed = forecast.windSpeed || 16;
    const windGusts = forecast.windGusts || windSpeed + 12;
    const windDir = forecast.windDirection || 'WNW';
    document.getElementById('today-wind').textContent = `${windSpeed} km/h`;
    document.getElementById('today-wind-detail').textContent = `Gusts: ${windGusts} km/h • ${windDir}`;
    drawMiniChart('wind-chart', [windSpeed * 0.7, windSpeed, windGusts, windSpeed]);
}

// Update forecast charts
function updateForecastCharts(forecasts) {
    drawDailyTrendsChart(forecasts);
    drawWindProfileChart(forecasts);
    drawSPMOverviewChart(forecasts);
}

// Draw mini chart for today cards
function drawMiniChart(canvasId, data) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    
    // Set canvas size for mini charts
    canvas.width = canvas.offsetWidth || 200;
    canvas.height = canvas.offsetHeight || 40;
    
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;
    
    ctx.clearRect(0, 0, width, height);
    
    const max = Math.max(...data);
    const min = Math.min(...data);
    const range = max - min || 1;
    
    ctx.strokeStyle = '#5a7a5a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    
    data.forEach((value, index) => {
        const x = (index / (data.length - 1)) * width;
        const y = height - ((value - min) / range) * height;
        
        if (index === 0) {
            ctx.moveTo(x, y);
        } else {
            ctx.lineTo(x, y);
        }
    });
    
    ctx.stroke();
}

// Draw daily trends chart
function drawDailyTrendsChart(forecasts) {
    const canvas = document.getElementById('daily-trends-chart');
    if (!canvas) return;
    
    // Set canvas size
    const container = canvas.parentElement;
    canvas.width = container.clientWidth;
    canvas.height = container.clientHeight;
    
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;
    
    ctx.clearRect(0, 0, width, height);
    
    const padding = 40;
    const chartWidth = width - padding * 2;
    const chartHeight = height - padding * 2;
    
    // Draw axes
    ctx.strokeStyle = '#e0e0e0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padding, padding);
    ctx.lineTo(padding, height - padding);
    ctx.lineTo(width - padding, height - padding);
    ctx.stroke();
    
    // Prepare data
    const rainData = forecasts.map(f => f.rainfall);
    const tempData = forecasts.map(f => f.temp.current || f.temp);
    const humidityData = forecasts.map(f => f.humidity);
    const spmData = forecasts.map(f => f.spm);
    
    // Normalize data
    const maxRain = Math.max(...rainData);
    const maxTemp = Math.max(...tempData);
    const maxHumidity = Math.max(...humidityData);
    const maxSPM = Math.max(...spmData);
    
    // Draw lines
    drawLine(ctx, rainData, maxRain, padding, chartWidth, chartHeight, '#4a90e2');
    drawLine(ctx, tempData, maxTemp, padding, chartWidth, chartHeight, '#e67e22');
    drawLine(ctx, humidityData, maxHumidity, padding, chartWidth, chartHeight, '#3498db');
    drawLine(ctx, spmData, maxSPM, padding, chartWidth, chartHeight, '#9b59b6');
}

function drawLine(ctx, data, max, padding, width, height, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    
    data.forEach((value, index) => {
        const x = padding + (index / (data.length - 1)) * width;
        const y = padding + height - (value / max) * height;
        
        if (index === 0) {
            ctx.moveTo(x, y);
        } else {
            ctx.lineTo(x, y);
        }
    });
    
    ctx.stroke();
}

// Draw wind profile chart
function drawWindProfileChart(forecasts) {
    const canvas = document.getElementById('wind-profile-chart');
    if (!canvas) return;
    
    // Set canvas size
    const container = canvas.parentElement;
    canvas.width = container.clientWidth;
    canvas.height = container.clientHeight;
    
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;
    
    ctx.clearRect(0, 0, width, height);
    
    const maxWind = Math.max(...forecasts.map(f => f.windGusts || f.windSpeed + 10));
    
    forecasts.forEach((forecast, index) => {
        const x = (index / forecasts.length) * width;
        const barHeight = ((forecast.windSpeed || 0) / maxWind) * height * 0.8;
        const gustHeight = ((forecast.windGusts || forecast.windSpeed) / maxWind) * height * 0.8;
        
        // Draw bar
        ctx.fillStyle = '#7a9a7a';
        ctx.fillRect(x, height - barHeight, width / forecasts.length - 5, barHeight);
        
        // Draw gust indicator
        ctx.strokeStyle = '#5a7a5a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + (width / forecasts.length - 5) / 2, height - gustHeight);
        ctx.lineTo(x + (width / forecasts.length - 5) / 2, height - barHeight);
        ctx.stroke();
    });
}

// Draw SPM overview chart
function drawSPMOverviewChart(forecasts) {
    const canvas = document.getElementById('spm-overview-chart');
    if (!canvas) return;
    
    // Set canvas size
    const container = canvas.parentElement;
    canvas.width = container.clientWidth;
    canvas.height = container.clientHeight;
    
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;
    
    ctx.clearRect(0, 0, width, height);
    
    const maxSPM = Math.max(...forecasts.map(f => f.spm));
    
    forecasts.forEach((forecast, index) => {
        const x = (index / forecasts.length) * width;
        const barWidth = width / forecasts.length - 5;
        const barHeight = (forecast.spm / maxSPM) * height * 0.8;
        
        // Color based on air quality
        let color = '#4CAF50'; // Good
        if (forecast.spm > 35) color = '#FF9800'; // Moderate
        if (forecast.spm > 55) color = '#F44336'; // Unhealthy
        
        ctx.fillStyle = color;
        ctx.fillRect(x, height - barHeight, barWidth, barHeight);
    });
}

// Update daily breakdown table
function updateDailyTable(forecasts) {
    const tbody = document.getElementById('daily-table-body');
    tbody.innerHTML = '';
    
    forecasts.forEach(forecast => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${forecast.dayOfWeek}</td>
            <td>${forecast.rainfall.toFixed(1)}</td>
            <td>${Math.round(forecast.temp.max || forecast.temp.current + 3)}/${Math.round(forecast.temp.min || forecast.temp.current - 5)}</td>
            <td>${forecast.humidity}</td>
            <td>${forecast.windSpeed}</td>
            <td>${forecast.spm}</td>
            <td>${forecast.summary}</td>
        `;
        tbody.appendChild(row);
    });
}

// Update advisories
function updateAdvisories(current, forecasts) {
    // Rain advisory
    const maxRainProbability = Math.max(...forecasts.map(f => f.rainProbability));
    const rainForecast = forecasts.find(f => f.rainProbability > 50);
    document.getElementById('rain-advisory-value').textContent = `${maxRainProbability}% chance`;
    if (rainForecast) {
        document.getElementById('rain-advisory-detail').textContent = `Showers expected ${rainForecast.dayOfWeek} 2-6 PM`;
    } else {
        document.getElementById('rain-advisory-detail').textContent = 'Low chance of rain';
    }
    
    // Heat comfort
    const maxTemp = Math.max(...forecasts.map(f => f.temp.max || f.temp.current));
    document.getElementById('heat-advisory-value').textContent = `${Math.round(maxTemp)} °C max`;
    const comfortLevel = maxTemp > 25 ? 'Warm' : maxTemp > 20 ? 'Comfortable' : 'Cool';
    document.getElementById('heat-advisory-btn').textContent = comfortLevel;
    document.getElementById('heat-advisory-detail').textContent = maxTemp > 25 ? 'Stay hydrated' : 'Mild and pleasant';
    
    // Air particles
    const avgSPM = Math.round(forecasts.reduce((sum, f) => sum + f.spm, 0) / forecasts.length);
    document.getElementById('air-advisory-value').textContent = `${avgSPM} µg/m³`;
    const airQuality = avgSPM <= 12 ? 'Good' : avgSPM <= 35 ? 'Moderate' : 'Unhealthy';
    document.getElementById('air-advisory-btn').textContent = airQuality;
    document.getElementById('air-advisory-detail').textContent = avgSPM > 35 ? 'Limit outdoor exercise if sensitive' : 'Air quality is acceptable';
    
    // Wind impact
    const maxGusts = Math.max(...forecasts.map(f => f.windGusts || f.windSpeed + 10));
    document.getElementById('wind-advisory-value').textContent = `${maxGusts} km/h gusts`;
    const windLevel = maxGusts > 40 ? 'Strong' : maxGusts > 25 ? 'Breezy' : 'Calm';
    document.getElementById('wind-advisory-btn').textContent = windLevel;
    document.getElementById('wind-advisory-detail').textContent = maxGusts > 25 ? 'This afternoon peaks' : 'Gentle breeze';
}

// Helper functions
function getRandomWindDirection() {
    const directions = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
    return directions[Math.floor(Math.random() * directions.length)];
}

// Export to CSV
function exportToCSV() {
    if (!forecastData || forecastData.length === 0) return;
    
    const headers = ['Date', 'Rain (mm)', 'Temp Max (°C)', 'Temp Min (°C)', 'Humidity (%)', 'Wind (km/h)', 'SPM (µg/m³)', 'Summary'];
    const rows = forecastData.map(f => [
        f.dayOfWeek,
        f.rainfall.toFixed(1),
        Math.round(f.temp.max || f.temp.current + 3),
        Math.round(f.temp.min || f.temp.current - 5),
        f.humidity,
        f.windSpeed,
        f.spm,
        f.summary
    ]);
    
    const csvContent = [
        headers.join(','),
        ...rows.map(row => row.join(','))
    ].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `climate-forecast-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
}

