// Air Quality - Real-time using OpenAQ (no API key required) with graceful fallback

const OPENWEATHER_API_KEY = 'demo'; // optional for geocoding only

let aqLocation = { name: 'San Francisco, CA', lat: 37.7749, lon: -122.4194 };
let aqMeasurements = [];

document.addEventListener('DOMContentLoaded', () => {
	// try to set a local hero image from user's Downloads; this will quietly fail if file is not present
	setLocalHeroImage();
	initAQEvents();
	bootstrapGeolocation();
});

// Attempt to set the hero image to a local file (Windows Downloads path). Uses file:// URL.
function setLocalHeroImage() {
	try {
		const img = document.querySelector('.hero-graphic-img');
		if (!img) return;
		const localPath = 'file:///C:/Users/LENOVO/Downloads/The carbon footprint of beef production.jpeg';
		img.src = localPath;
		img.addEventListener('error', () => {
			// If local file isn't available, hide the img so the decorative background shows
			img.style.display = 'none';
		});
	} catch (e) {
		// ignore errors
	}
}

function initAQEvents() {
	const input = document.getElementById('aq-location');
	const clear = document.getElementById('aq-clear');
	const radius = document.getElementById('aq-radius');
	const range = document.getElementById('aq-range');

	input.addEventListener('keypress', (e) => { if (e.key === 'Enter') geocodeAndLoad(); });
	clear.addEventListener('click', () => { input.value = ''; });
	radius.addEventListener('change', loadAirQuality);
	range.addEventListener('change', loadAirQuality);
	document.getElementById('refresh-coverage').addEventListener('click', loadAirQuality);
}

function bootstrapGeolocation() {
	if (navigator.geolocation) {
		navigator.geolocation.getCurrentPosition((pos) => {
			aqLocation.lat = pos.coords.latitude;
			aqLocation.lon = pos.coords.longitude;
			loadAirQuality();
		}, () => loadAirQuality());
	} else {
		loadAirQuality();
	}
}

async function geocodeAndLoad() {
	const q = (document.getElementById('aq-location').value || '').trim();
	if (!q) return loadAirQuality();
	try {
		const url = `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(q)}&limit=1&appid=${OPENWEATHER_API_KEY}`;
		const res = await fetch(url);
		if (res.ok) {
			const data = await res.json();
			if (data && data[0]) {
				aqLocation = { name: `${data[0].name}, ${data[0].country}` , lat: data[0].lat, lon: data[0].lon };
			}
		}
	} catch {}
	loadAirQuality();
}

async function loadAirQuality() {
	try {
		const radius = Number(document.getElementById('aq-radius').value || 10000);
		const hours = Number(document.getElementById('aq-range').value || 24);
		const since = new Date(Date.now() - hours * 3600 * 1000).toISOString();

		// OpenAQ latest measurements around coordinates
		const url = `https://api.openaq.org/v2/measurements?coordinates=${aqLocation.lat},${aqLocation.lon}&radius=${radius}&date_from=${since}&limit=200&order_by=datetime&sort=desc`;
		const res = await fetch(url);
		if (!res.ok) throw new Error('OpenAQ error');
		const json = await res.json();
		aqMeasurements = json.results || [];
		updateUIFromMeasurements();
	} catch (e) {
		// Fallback to realistic mock data
		aqMeasurements = generateMockAQ();
		updateUIFromMeasurements();
	}
}

function updateUIFromMeasurements() {
	// Aggregate latest values per pollutant
	const latestByParam = {};
	const stations = new Map();
	const spark = [];

	for (const m of aqMeasurements) {
		if (!latestByParam[m.parameter]) latestByParam[m.parameter] = m;
		stations.set(m.locationId || m.location || 'station', m);
		if (m.parameter === 'pm25') spark.push(m.value);
	}

	// Prepare values
	const pm25 = getValue(latestByParam, 'pm25');
	const pm10 = getValue(latestByParam, 'pm10');
	const o3 = getValue(latestByParam, 'o3');
	const no2 = getValue(latestByParam, 'no2');
	const so2 = getValue(latestByParam, 'so2');
	const co = getValue(latestByParam, 'co');

	const aqi = computeAQI({ pm25, pm10, o3, no2, so2, co });
	const band = aqiBand(aqi);

	document.getElementById('aqi-value').textContent = isFinite(aqi) ? Math.round(aqi) : '--';
	document.getElementById('aqi-band').textContent = band.label;
	document.getElementById('aqi-band').style.color = band.color;
	document.getElementById('aq-dominant').textContent = band.dominant;

	// Overview placeholder metrics (simple heuristics)
	document.getElementById('metric-industrial').textContent = `${(Math.max(0, pm10 || 20) * 0.21).toFixed(1)} kt`;
	document.getElementById('metric-transport').textContent = `${(Math.max(0, no2 || 18) * 0.12).toFixed(1)} kt`;
	document.getElementById('metric-receptor').textContent = `${(Math.random()*3+1).toFixed(1)} km`;

	// Stations
	const list = document.getElementById('station-list');
	list.innerHTML = '';
	[...stations.values()].slice(0,8).forEach(s => {
		const li = document.createElement('li');
		li.innerHTML = `<span>${s.location || s.locationId}</span><span>${new Date(s.date.utc).toLocaleTimeString()} </span>`;
		list.appendChild(li);
	});
	document.getElementById('coverage').textContent = `${stations.size} active sensors`;

	// Table
	const tbody = document.getElementById('aq-tbody');
	tbody.innerHTML = '';
	const grouped = groupLatestByTime(aqMeasurements);
	grouped.slice(0, 30).forEach(r => {
		const tr = document.createElement('tr');
		tr.innerHTML = `
			<td>${new Date(r.time).toLocaleString()}</td>
			<td>${fmt(r.pm25)}</td>
			<td>${fmt(r.pm10)}</td>
			<td>${fmt(r.o3)}</td>
			<td>${fmt(r.no2)}</td>
			<td>${fmt(r.so2)}</td>
			<td>${fmt(r.co)}</td>
			<td>${r.station}</td>
		`;
		tbody.appendChild(tr);
	});

	// Sparkline for PM2.5
	drawSpark('aqi-24h', spark.reverse());

	// Actions text
	document.getElementById('act-eff').textContent = band.aid.energy;
	document.getElementById('act-transit').textContent = band.aid.transit;
	document.getElementById('act-leak').textContent = band.aid.leak;
}

function getValue(map, key) { return map[key] ? map[key].value : undefined; }
function fmt(v) { return v === undefined ? '-' : Math.round(v); }

function groupLatestByTime(list) {
	// Merge by hour & station
	const bucket = new Map();
	for (const m of list) {
		const t = new Date(m.date.utc);
		t.setMinutes(0,0,0);
		const key = `${t.toISOString()}|${m.location || m.locationId}`;
		if (!bucket.has(key)) bucket.set(key, { time: t.toISOString(), station: m.location || m.locationId });
		bucket.get(key)[m.parameter] = m.value;
	}
	return [...bucket.values()].sort((a,b)=> new Date(b.time)-new Date(a.time));
}

function computeAQI({ pm25, pm10 }) {
	// US EPA breakpoints for PM2.5 and PM10 (dominant pollutant only)
	const aqiPm25 = pm25 !== undefined ? scale(pm25, [0,12,35.4,55.4,150.4,250.4,500.4], [0,50,100,150,200,300,500]) : -1;
	const aqiPm10 = pm10 !== undefined ? scale(pm10, [0,54,154,254,354,424,604], [0,50,100,150,200,300,500]) : -1;
	const aqi = Math.max(aqiPm25, aqiPm10);
	computeAQI._dominant = aqiPm25 >= aqiPm10 ? 'PM2.5' : 'PM10';
	return aqi;
}

function aqiBand(aqi) {
	const dominant = computeAQI._dominant || '--';
	if (!isFinite(aqi) || aqi < 0) return { label:'Unavailable', color:'#6a6a6a', dominant:'--', aid: advice('moderate') };
	if (aqi<=50) return { label:'Good', color:'#2ecc71', dominant, aid: advice('good') };
	if (aqi<=100) return { label:'Moderate', color:'#f1c40f', dominant, aid: advice('moderate') };
	if (aqi<=150) return { label:'Unhealthy (Sensitive)', color:'#e67e22', dominant, aid: advice('sensitive') };
	if (aqi<=200) return { label:'Unhealthy', color:'#e74c3c', dominant, aid: advice('unhealthy') };
	if (aqi<=300) return { label:'Very Unhealthy', color:'#8e44ad', dominant, aid: advice('very') };
	return { label:'Hazardous', color:'#7f1d1d', dominant, aid: advice('hazard') };
}

function advice(level){
	const map = {
		good:{energy:'Open windows; natural ventilation works well.', transit:'Great day for walking/cycling.', leak:'No special action.'},
		moderate:{energy:'Ventilate during mid-day; avoid rush-hour.', transit:'Prefer public transit over cars.', leak:'Check for indoor smoke sources.'},
		sensitive:{energy:'Use recirculation indoors; run purifier if available.', transit:'Limit strenuous outdoor activity if sensitive.', leak:'Seal kitchen/indoor combustion leaks.'},
		unhealthy:{energy:'Keep windows closed; use purifier.', transit:'Reduce outdoor exposure.', leak:'Inspect gas/leak sources.'},
		very:{energy:'Run HEPA purifier; avoid outdoor air intake.', transit:'Avoid outdoor activity.', leak:'Check HVAC filters.'},
		hazard:{energy:'Shelter indoors with filtration.', transit:'Avoid travel outdoors.', leak:'Use N95 if outside.'}
	};
	return map[level] || map.moderate;
}

function scale(x, bp, aqi) {
	for (let i=1;i<bp.length;i++) {
		if (x<=bp[i]) {
			const Cl=bp[i-1], Ch=bp[i], Il=aqi[i-1], Ih=aqi[i];
			return ((Ih-Il)/(Ch-Cl))*(x-Cl)+Il;
		}
	}
	return aqi[aqi.length-1];
}

function drawSpark(canvasId, data) {
	const canvas = document.getElementById(canvasId);
	if (!canvas) return;
	canvas.width = canvas.clientWidth || 300; canvas.height = 60;
	const ctx = canvas.getContext('2d');
	ctx.clearRect(0,0,canvas.width,canvas.height);
	if (!data || data.length===0) return;
	const max = Math.max(...data); const min = Math.min(...data);
	ctx.strokeStyle = '#5a7a5a'; ctx.lineWidth = 2; ctx.beginPath();
	data.forEach((v,i)=>{
		const x = (i/(data.length-1))*canvas.width;
		const y = canvas.height - ((v-min)/(max-min||1))*canvas.height;
		if (i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
	});
	ctx.stroke();
}

function generateMockAQ(){
	const arr=[]; const now=Date.now();
	for(let i=0;i<120;i++){
		const t=new Date(now - i*60*60*1000).toISOString();
		arr.push({ parameter:'pm25', value: 10+Math.random()*40, date:{utc:t}, location:'Mock Station A' });
		arr.push({ parameter:'pm10', value: 20+Math.random()*60, date:{utc:t}, location:'Mock Station A' });
		arr.push({ parameter:'o3', value: 30+Math.random()*50, date:{utc:t}, location:'Mock Station B' });
		arr.push({ parameter:'no2', value: 15+Math.random()*40, date:{utc:t}, location:'Mock Station C' });
	}
	return arr;
}


