// IMPORTANT: Replace "YOUR_API_KEY" with your actual API key from a weather service like OpenWeatherMap
const apiKey = "YOUR_API_KEY"; 

const weatherInfo = document.getElementById('weather-info');
const locationElement = document.getElementById('location');

function fetchWeatherByCoords(lat, lon) {
    const url = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${apiKey}&units=metric`;
    fetch(url)
        .then(response => response.json())
        .then(data => {
            if (data.cod === 200) {
                displayWeather(data);
            } else {
                showError(data.message);
            }
        })
        .catch(error => {
            console.error('Error fetching weather data:', error);
            showError('Failed to fetch weather data.');
        });
}

function displayWeather(data) {
    if (locationElement) {
        locationElement.textContent = `${data.name}, ${data.sys.country}`;
    }
    if (weatherInfo) {
        weatherInfo.innerHTML = `
            <p>Temperature: ${data.main.temp}°C</p>
            <p>Weather: ${data.weather[0].main}</p>
            <p>Humidity: ${data.main.humidity}%</p>
        `;
    }
}

function showError(message) {
    if (locationElement) {
        locationElement.textContent = 'Location not found';
    }
    if (weatherInfo) {
        weatherInfo.innerHTML = `<p class="error">${message}</p>`;
    }
}

function getLocation() {
    if (navigator.geolocation) { // <mcreference link="https://www.w3schools.com/html/html5_geolocation.asp" index="2">2</mcreference> <mcreference link="https://www.geoapify.com/how-to-get-user-location-with-javascript/" index="4">4</mcreference>
        navigator.geolocation.getCurrentPosition(position => { // <mcreference link="https://www.w3schools.com/html/html5_geolocation.asp" index="2">2</mcreference>
            const { latitude, longitude } = position.coords;
            fetchWeatherByCoords(latitude, longitude);
        }, error => {
            showError('Unable to retrieve your location. Please allow location access.');
            console.error('Geolocation error:', error);
        });
    } else {
        showError("Geolocation is not supported by your browser.");
    }
}

function fetchWeatherByCity(city) {
    const url = `https://api.openweathermap.org/data/2.5/weather?q=${city}&appid=${apiKey}&units=metric`;
    fetch(url)
        .then(response => response.json())
        .then(data => {
            if (data.cod === 200) {
                displayWeather(data);
            } else {
                showError(data.message);
            }
        })
        .catch(error => {
            console.error('Error fetching weather data:', error);
            showError('Failed to fetch weather data.');
        });
}

// Mapbox access token (replace with your own token)
const mapboxToken = "YOUR_MAPBOX_ACCESS_TOKEN";

function showMap(lat, lon) {
    if (!window.mapboxgl) {
        const script = document.createElement('script');
        script.src = 'https://api.mapbox.com/mapbox-gl-js/v2.15.0/mapbox-gl.js';
        script.onload = () => {
            mapboxgl.accessToken = mapboxToken;
            renderMap(lat, lon);
        };
        document.head.appendChild(script);
        const link = document.createElement('link');
        link.href = 'https://api.mapbox.com/mapbox-gl-js/v2.15.0/mapbox-gl.css';
        link.rel = 'stylesheet';
        document.head.appendChild(link);
    } else {
        mapboxgl.accessToken = mapboxToken;
        renderMap(lat, lon);
    }
}

function renderMap(lat, lon) {
    const mapDiv = document.getElementById('map');
    if (!mapDiv) return;
    mapDiv.innerHTML = '';
    const map = new mapboxgl.Map({
        container: 'map',
        style: 'mapbox://styles/mapbox/streets-v11',
        center: [lon, lat],
        zoom: 12
    });
    new mapboxgl.Marker().setLngLat([lon, lat]).addTo(map);
}

function geocodeLocation(searchText) {
    const url = `https://api.mapbox.com/search/geocode/v6/forward?q=${encodeURIComponent(searchText)}&access_token=${mapboxToken}`;
    fetch(url)
        .then(response => response.json())
        .then(data => {
            if (data.features && data.features.length > 0) {
                const coords = data.features[0].geometry.coordinates;
                showMap(coords[1], coords[0]);
            }
        });
}

document.addEventListener('DOMContentLoaded', () => {
    getLocation();

    const searchBtn = document.getElementById('search-btn');
    const locationInput = document.getElementById('location-input');

    if (searchBtn && locationInput) {
        searchBtn.addEventListener('click', () => {
            const city = locationInput.value;
            if (city) {
                fetchWeatherByCity(city);
                geocodeLocation(city);
            }
        });
    }

    // Show map for user's location after geolocation
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(position => {
            showMap(position.coords.latitude, position.coords.longitude);
        });
    }
});