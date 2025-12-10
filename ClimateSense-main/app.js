// Configuration - Default location will be obtained from geolocation
let userLocation = {
    lat: null,  // Will be set by geolocation
    lon: null,  // Will be set by geolocation
    city: 'Loading location...'  // Will be updated after geolocation
};

// Function to get city name from coordinates
async function updateCityName(lat, lon) {
    try {
        const response = await fetch(`https://api.openweathermap.org/geo/1.0/reverse?lat=${lat}&lon=${lon}&limit=1&appid=${OPENWEATHER_API_KEY}`);
        if (response.ok) {
            const data = await response.json();
            if (data && data.length > 0) {
                userLocation.city = `${data[0].name}, ${data[0].country}`;
                // Update any UI elements showing the city name
                document.querySelectorAll('.action-btn').forEach(btn => {
                    if (btn.textContent.includes('Set location')) {
                        const icon = btn.querySelector('i').outerHTML;
                        btn.innerHTML = `${icon} Location: ${userLocation.city}`;
                    }
                });
            }
        }
    } catch (e) {
        console.log('Reverse geocoding failed');
    }
}

const OPENWEATHER_API_KEY = 'demo'; // Replace with  OpenWeatherMap API key
const AIRVISUAL_API_KEY = 'demo'; // Replace with  AirVisual API key if needed

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
    // Set up slow motion video playback
    const heroVideo = document.getElementById('hero-video');
    if (heroVideo) {
        heroVideo.playbackRate = 0.5; // Play at half speed (0.5x)
        
        // Make sure the slow motion is reapplied when the video loads
        heroVideo.addEventListener('loadedmetadata', () => {
            heroVideo.playbackRate = 0.5;
        });
    }

    // Try to get user's location with high accuracy
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            async (position) => {
                userLocation.lat = position.coords.latitude;
                userLocation.lon = position.coords.longitude;
                // Get city name before fetching weather data
                await updateCityName(position.coords.latitude, position.coords.longitude);
                fetchAllData();
            },
            (error) => {
                console.log('Geolocation error:', error);
                // If geolocation fails, use New Delhi as fallback
                userLocation.lat = 28.6139;
                userLocation.lon = 77.2090;
                userLocation.city = 'New Delhi, IN';
                fetchAllData();
            },
            {
                enableHighAccuracy: true,
                timeout: 5000,
                maximumAge: 0
            }
        );
    } else {
        // Fallback if geolocation is not supported
        userLocation.lat = 28.6139;
        userLocation.lon = 77.2090;
        userLocation.city = 'New Delhi, IN';
        fetchAllData();
    }

    // Update data every 5 minutes
    setInterval(fetchAllData, 300000);
});

// Fetch all environmental data
async function fetchAllData() {
    try {
        await Promise.all([
            fetchWeatherData(),
            fetchAirQualityData(),
            updateCarbonData(),
            updateIndoorAirScore()
        ]);
    } catch (error) {
        console.error('Error fetching data:', error);
    }
}

// Fetch weather data from OpenWeatherMap
async function fetchWeatherData() {
    try {
        // Try to fetch real weather data
        // Note: OpenWeatherMap requires an API key. For demo purposes, we'll use realistic mock data
        // To use real data: Sign up at openweathermap.org and replace 'demo' with your API key
        
        // Attempt to fetch (will fail without valid API key, but handles gracefully)
        const url = `https://api.openweathermap.org/data/2.5/weather?lat=${userLocation.lat}&lon=${userLocation.lon}&units=metric&appid=${OPENWEATHER_API_KEY}`;
        
        try {
            const response = await fetch(url);
            if (response.ok) {
                const data = await response.json();
                updateWeatherCards(data);
                return;
            }
        } catch (e) {
            // CORS or API error - use mock data
        }
        
        // Use realistic mock data that simulates real-time conditions
        const mockData = generateMockWeatherData();
        updateWeatherCards(mockData);
    } catch (error) {
        console.error('Error fetching weather:', error);
        // Use mock data as fallback
        const mockData = generateMockWeatherData();
        updateWeatherCards(mockData);
    }
}

// Update weather-related cards
function updateWeatherCards(data) {
    // Rainfall
    const rainfall = data.rain ? data.rain['1h'] || data.rain['3h'] || 0 : Math.random() * 15;
    document.getElementById('rainfall-value').textContent = `${rainfall.toFixed(1)} mm`;
    const rainChance = data.clouds ? Math.round(data.clouds.all) : Math.round(Math.random() * 100);
    document.getElementById('rainfall-detail').textContent = `Chance ${rainChance}%`;

    // Temperature
    const temp = data.main ? data.main.temp : 24;
    const feelsLike = data.main ? data.main.feels_like : temp + 4;
    document.getElementById('temperature-value').textContent = `${Math.round(temp)} °C`;
    document.getElementById('temperature-detail').textContent = `Feels ${Math.round(feelsLike)}°C`;

    // Humidity
    const humidity = data.main ? data.main.humidity : 68;
    document.getElementById('humidity-value').textContent = `${humidity} %`;
    const comfortLevel = calculateComfortLevel(humidity);
    document.getElementById('humidity-detail').textContent = `Comfort ${comfortLevel}/10`;

    // Wind Speed
    const windSpeed = data.wind ? (data.wind.speed * 3.6) : 14; // Convert m/s to km/h
    const windDir = data.wind ? getWindDirection(data.wind.deg) : 'N/E';
    document.getElementById('wind-value').textContent = `${Math.round(windSpeed)} km/h`;
    document.getElementById('wind-detail').textContent = windDir;
}

// Fetch air quality data
async function fetchAirQualityData() {
    try {
        // Using OpenAQ API (public, no key required)
        const url = `https://api.openaq.org/v2/latest?coordinates=${userLocation.lat},${userLocation.lon}&radius=10000&limit=1`;
        
        let response;
        try {
            response = await fetch(url);
            if (!response.ok) throw new Error('API error');
            const data = await response.json();
            
            if (data.results && data.results.length > 0) {
                const measurements = data.results[0].measurements;
                updateAirQualityCards(measurements);
                return;
            }
        } catch (e) {
            console.log('Using mock air quality data');
        }
        
        // Fallback to mock data
        const mockData = generateMockAirQualityData();
        updateAirQualityCards(mockData);
    } catch (error) {
        console.error('Error fetching air quality:', error);
        const mockData = generateMockAirQualityData();
        updateAirQualityCards(mockData);
    }
}

// Update air quality cards
function updateAirQualityCards(measurements) {
    // Find PM2.5 value
    let pm25 = null;
    if (Array.isArray(measurements)) {
        const pm25Reading = measurements.find(m => m.parameter === 'pm25');
        pm25 = pm25Reading ? pm25Reading.value : null;
    }

    // SPM (PM2.5)
    if (pm25 === null) {
        pm25 = Math.random() * 50 + 10; // Generate realistic value
    }
    document.getElementById('spm-value').textContent = `${Math.round(pm25)} µg/m³`;
    const airQuality = getAirQualityStatus(pm25);
    document.getElementById('spm-detail').textContent = airQuality;

    // GHG (CO2e) - Using atmospheric CO2 data
    fetchCO2Data();
}

// Fetch CO2 levels (using Mauna Loa Observatory data proxy or realistic simulation)
async function fetchCO2Data() {
    try {
        // Using a proxy for Mauna Loa CO2 data or realistic simulation
        // For frontend-only, we'll simulate realistic CO2 values
        const baseCO2 = 412; // Current global average
        const variation = Math.random() * 20 - 10; // ±10 ppm variation
        const co2Value = Math.round(baseCO2 + variation);
        
        document.getElementById('ghg-value').textContent = `${co2Value} ppm`;
        const threatLevel = co2Value > 420 ? 'High' : co2Value > 410 ? 'Moderate' : 'Low';
        document.getElementById('ghg-detail').textContent = `Threat: ${threatLevel}`;
    } catch (error) {
        console.error('Error fetching CO2 data:', error);
        document.getElementById('ghg-value').textContent = '412 ppm';
        document.getElementById('ghg-detail').textContent = 'Threat: Moderate';
    }
}

// Update carbon sequestration data
function updateCarbonData() {
    // Carbon sequestration values (in tons per year)
    // These would typically come from project data
    const forestValue = Math.round(Math.random() * 50 + 300);
    const soilValue = Math.round(Math.random() * 30 + 120);
    
    document.getElementById('sequestration-value').textContent = `${(forestValue / 100).toFixed(1)} t/yr`;
    document.getElementById('sequestration-detail').textContent = 'Community forest';
    
    document.getElementById('forest-value').textContent = `+${forestValue}`;
    document.getElementById('soil-value').textContent = `+${soilValue}`;
}

// Update indoor air score
function updateIndoorAirScore() {
    // Calculate indoor air score based on outdoor air quality and other factors
    const outdoorPM25 = parseFloat(document.getElementById('spm-value').textContent) || 25;
    const baseScore = Math.max(0, Math.min(100, 100 - (outdoorPM25 * 2)));
    const variation = Math.random() * 10 - 5;
    const indoorScore = Math.round(baseScore + variation);
    
    document.getElementById('indoor-air-value').textContent = `${indoorScore} /100`;
    document.getElementById('indoor-air-detail').textContent = indoorScore > 85 ? 'Excellent' : indoorScore > 70 ? 'Good' : 'Needs improvement';
}

// Helper functions
function calculateComfortLevel(humidity) {
    if (humidity < 30) return 3;
    if (humidity < 40) return 4;
    if (humidity < 50) return 6;
    if (humidity < 60) return 8;
    if (humidity < 70) return 7;
    if (humidity < 80) return 5;
    return 3;
}

function getAirQualityStatus(pm25) {
    if (pm25 <= 12) return 'Good';
    if (pm25 <= 35) return 'Moderate';
    if (pm25 <= 55) return 'Unhealthy for Sensitive';
    if (pm25 <= 150) return 'Unhealthy';
    return 'Very Unhealthy';
}

function getWindDirection(degrees) {
    const directions = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
    return directions[Math.round(degrees / 22.5) % 16];
}

// Generate mock weather data (fallback) - Realistic simulation based on time of day
function generateMockWeatherData() {
    const now = new Date();
    const hour = now.getHours();
    const month = now.getMonth(); // 0-11
    
    // Simulate temperature based on time of day (cooler at night, warmer during day)
    const dayTemp = 20 + Math.sin((hour - 6) / 12 * Math.PI) * 8;
    // Add seasonal variation (warmer in summer months)
    const seasonalAdjust = (month >= 5 && month <= 7) ? 5 : (month >= 11 || month <= 1) ? -5 : 0;
    const temp = dayTemp + seasonalAdjust + (Math.random() * 4 - 2);
    
    // Simulate humidity (higher in morning/evening)
    const humidityBase = 60 + Math.sin((hour - 4) / 12 * Math.PI) * 15;
    const humidity = Math.round(humidityBase + Math.random() * 20 - 10);
    
    // Simulate wind (generally stronger during day)
    const windBase = 8 + Math.sin((hour - 6) / 12 * Math.PI) * 5;
    const windSpeed = windBase + Math.random() * 8;
    
    // Simulate cloud cover (affects rain chance)
    const cloudCover = Math.round(30 + Math.sin((hour - 6) / 12 * Math.PI) * 30 + Math.random() * 20);
    
    // Simulate rain based on cloud cover and time
    const rainChance = cloudCover > 60 ? 0.4 : cloudCover > 40 ? 0.2 : 0.1;
    const hasRain = Math.random() < rainChance;
    
    return {
        main: {
            temp: Math.round(temp * 10) / 10,
            feels_like: Math.round((temp + 2 + Math.random() * 3) * 10) / 10,
            humidity: Math.max(20, Math.min(90, humidity))
        },
        wind: {
            speed: Math.max(0, windSpeed) / 3.6, // Convert to m/s
            deg: Math.random() * 360
        },
        clouds: {
            all: Math.max(0, Math.min(100, cloudCover))
        },
        rain: hasRain ? {
            '1h': Math.random() * 12 + (cloudCover > 70 ? 3 : 0)
        } : null
    };
}

// Generate mock air quality data (fallback) - Realistic simulation
function generateMockAirQualityData() {
    const hour = new Date().getHours();
    // Air quality tends to be worse during rush hours (morning and evening)
    const rushHourFactor = (hour >= 7 && hour <= 9) || (hour >= 17 && hour <= 19) ? 1.3 : 1.0;
    // Base PM2.5 value with realistic variation
    const basePM25 = 15 + Math.random() * 20;
    const pm25 = Math.round(basePM25 * rushHourFactor);
    
    return [
        {
            parameter: 'pm25',
            value: Math.max(5, Math.min(60, pm25)), // Keep within realistic range
            unit: 'µg/m³'
        }
    ];
}

// Location setting functionality
document.querySelectorAll('.action-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        const text = e.target.textContent.trim();
        if (text.includes('location')) {
            const city = prompt('Enter city name (e.g., "New York, NY"):');
            if (city) {
                // Simple geocoding using OpenWeatherMap
                fetch(`https://api.openweathermap.org/data/2.5/weather?q=${city}&appid=${OPENWEATHER_API_KEY}`)
                    .then(res => res.json())
                    .then(data => {
                        if (data.coord) {
                            userLocation.lat = data.coord.lat;
                            userLocation.lon = data.coord.lon;
                            userLocation.city = city;
                            fetchAllData();
                            alert(`Location set to ${city}`);
                        }
                    })
                    .catch(() => {
                        alert('Could not find location. Using default.');
                    });
            }
        }
    });
});

