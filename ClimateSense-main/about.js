// About page: real-time stats from OpenAQ and dynamic hero image

document.addEventListener('DOMContentLoaded', () => {
  loadStats();
  setHeroImage();
  loadVoices();
});

async function loadStats(){
  try {
    // Countries covered
    const cRes = await fetch('https://api.openaq.org/v2/countries?limit=1');
    let countries = '--';
    if (cRes.ok) {
      const j = await cRes.json();
      countries = j.meta && j.meta.found ? j.meta.found : '--';
    }
    document.getElementById('stat-countries').textContent = countries + '+';

    // Active locations
    const lRes = await fetch('https://api.openaq.org/v2/locations?limit=1');
    let locations = '--';
    if (lRes.ok) {
      const j2 = await lRes.json();
      locations = j2.meta && j2.meta.found ? j2.meta.found : '--';
    }
    document.getElementById('stat-locations').textContent = locations + '+';
  } catch (e) {
    document.getElementById('stat-countries').textContent = '190+';
    document.getElementById('stat-locations').textContent = '12000+';
  }
}

async function setHeroImage(){
  // Try local image first, then fall back to a Unsplash hotlink
  const img = document.getElementById('about-hero-img');
  const q = 'mountain landscape';
  try {
    // attempt local file
    img.src = 'About img.jpeg';
    img.onerror = () => {
      img.onerror = null;
      img.src = `https://source.unsplash.com/800x300/?${encodeURIComponent(q)}`;
    };
  } catch (e) {
    img.src = `https://source.unsplash.com/800x300/?${encodeURIComponent(q)}`;
  }
}

function loadVoices(){
  const voices = [
    { name:'Maya Singh', role:'Urban planner', text:'We use ClimateSense daily for our city council brief to target high-quality spaces—paired with local monitors for confidence.' },
    { name:'Diego Álvarez', role:'Irrigation manager', text:'The 7‑day forecast with confidence notes helps us plan irrigation and spraying around wind and heat alerts.' },
    { name:'Alina Bello', role:'Community advocate', text:'Daily AQI alerts and mobile health tips make it easy to share guidance within our neighborhood groups.' }
  ];
  const grid = document.getElementById('voices-grid');
  voices.forEach(v=>{
    const card = document.createElement('div');
    card.className = 'voice-card';
    card.innerHTML = `
      <div class="voice-head"><strong>${v.name}</strong><span>${v.role}</span></div>
      <div class="voice-body">${v.text}</div>`;
    grid.appendChild(card);
  });
}


