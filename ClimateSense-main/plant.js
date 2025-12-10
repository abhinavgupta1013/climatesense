// Plants page JS - real-time plant info via OpenFarm, images + CO2/O2 model

const OPENFARM_SEARCH = 'https://openfarm.cc/api/v1/crops/?q='; // public API (no key)

// Baseline plant catalog with approximate per-plant rates at medium light (daily)
// Note: images included here reference local files (place them in the project folder). If a local file is missing, the code will fall back to OpenFarm/Unsplash.
const BASE_PLANTS = [
  { key:'snake-plant', name:'Snake Plant', sci:'Sansevieria trifasciata', co2: 52, o2: 18, light:'Low–Med', water:'Low', size:'Small', care:2, safety:'Pet-safe: No', image: 'Common Snake Plant Myths Debunked.jpeg' },
  { key:'areca-palm', name:'Areca Palm', sci:'Dypsis lutescens', co2: 218, o2: 154, light:'Med–High', water:'Med', size:'Medium', care:3, safety:'Pet-safe: Yes', image: 'Areca Palm.jpeg' },
  { key:'peace-lily', name:'Peace Lily', sci:'Spathiphyllum', co2: 170, o2: 122, light:'Low–Med', water:'Med', size:'Small', care:2, safety:'Pet-safe: No', image: 'Peace Lily (Spathiphyllum).jpeg' }
];

let plantMix = []; // {name, image, co2, o2, count}

document.addEventListener('DOMContentLoaded', () => {
  initUI();
  seedLibrary();
});

function initUI(){
  document.getElementById('plant-add').addEventListener('click', onQuickAdd);
  document.getElementById('plant-search').addEventListener('input', debounce(searchPlants, 300));
  ['space-select','light-select','horizon-select','sort-select'].forEach(id=>{
    const el = document.getElementById(id); if (el) el.addEventListener('change', recalc);
  });
  document.getElementById('import-openfarm').addEventListener('click', () => searchPlants());
  // Hero image cycles a live plant image based on filter description
  setHeroPhoto('indoor plants');
}

function seedLibrary(){
  const grid = document.getElementById('library-grid');
  grid.innerHTML = '';
  BASE_PLANTS.forEach(async (p)=>{
    // Prefer local image if specified; otherwise fetch from OpenFarm/Unsplash
    let image = p.image || '';
    if (!image) image = await fetchPlantImage(p.name);
    const card = createPlantCard({ ...p, image });
    grid.appendChild(card);
  });
  // Initialize table
  refreshTable();
}

async function fetchPlantImage(query){
  try{
    const res = await fetch(OPENFARM_SEARCH + encodeURIComponent(query));
    const data = await res.json();
    if (data && data.data && data.data[0] && data.data[0].attributes){
      const a = data.data[0].attributes;
      if (a.main_image_path) return `https://openfarm.cc${a.main_image_path}`;
    }
  }catch{}
  // Unsplash anonymous fallback (hotlinking with query) - front-end only
  return `https://source.unsplash.com/800x600/?${encodeURIComponent(query)},plant`;
}

function createPlantCard(p){
  const el = document.createElement('div');
  el.className = 'plant-card';
  el.innerHTML = `
    <img src="${p.image || ''}" alt="${p.name}">
    <div class="content">
      <div class="pill-row">
        <span class="pill">${p.sci || ''}</span>
        <span class="pill">${p.light}</span>
        <span class="pill">Water: ${p.water}</span>
      </div>
      <div class="metric-row"><strong>${p.name}</strong><span>${p.size}</span></div>
      <div class="metric-row"><span>CO₂</span><span>${p.co2} g/day</span></div>
      <div class="metric-row"><span>O₂</span><span>${p.o2} L/day</span></div>
      <div class="card-actions">
        <button class="mini-btn" data-add="${p.name}">Add to mix</button>
        <span class="pill">Care: ${p.care}/5</span>
      </div>
    </div>`;
  // Attach add handler
  el.querySelector('[data-add]')?.addEventListener('click', ()=> addToMix(p));
  // Image fallback: if local image fails to load, fetch an online image
  const imgEl = el.querySelector('img');
  if (imgEl) {
    imgEl.addEventListener('error', async () => {
      try {
        const fallback = await fetchPlantImage(p.name);
        imgEl.src = fallback;
      } catch (e) {
        imgEl.style.display = 'none';
      }
    });
    // If no src provided, immediately set to online fallback
    if (!p.image) fetchPlantImage(p.name).then(url=>imgEl.src = url).catch(()=>{});
  }
  return el;
}

async function onQuickAdd(){
  const q = (document.getElementById('plant-search').value || '').trim();
  if (!q) return;
  const image = await fetchPlantImage(q);
  const estimate = estimateFromText(q);
  addToMix({ name:q, image, co2:estimate.co2, o2:estimate.o2, light:estimate.light, water:estimate.water, size:estimate.size, care:3 });
}

function estimateFromText(q){
  const t = q.toLowerCase();
  const base = { co2: 120, o2: 80, light:'Med', water:'Med', size:'Small' };
  if (t.includes('palm')) return { ...base, co2:220, o2:150, size:'Medium' };
  if (t.includes('snake')) return { ...base, co2:52, o2:18, light:'Low', water:'Low' };
  if (t.includes('peace') || t.includes('lily')) return { ...base, co2:170, o2:122 };
  return base;
}

function addToMix(p){
  const existing = plantMix.find(x => x.name.toLowerCase() === p.name.toLowerCase());
  if (existing) existing.count += 1; else plantMix.push({ ...p, count:1 });
  recalc();
}

function recalc(){
  const light = document.getElementById('light-select').value;
  const horizon = document.getElementById('horizon-select').value;
  const factorLight = light==='low'?0.7: light==='high'?1.2: 1.0;
  const factorHorizon = horizon==='weekly'?7: horizon==='monthly'?30: 1;

  let totalCO2=0, totalO2=0;
  plantMix.forEach(p=>{
    totalCO2 += (p.co2 * factorLight) * p.count * factorHorizon;
    totalO2  += (p.o2  * factorLight) * p.count * factorHorizon;
  });
  document.getElementById('mix-co2').textContent = `${Math.round(totalCO2)} g CO₂/${horizon==='daily'?'day':horizon==='weekly'?'week':'month'}`;
  document.getElementById('mix-o2').textContent = `${Math.round(totalO2)} L O₂/${horizon==='daily'?'day':horizon==='weekly'?'week':'month'}`;

  drawSpark('mix-chart', plantMix.map(p=>p.co2*p.count*factorLight));
  refreshTable();
  drawCompare();
}

function refreshTable(){
  const tbody = document.getElementById('plant-table-body');
  tbody.innerHTML = '';
  plantMix.forEach((p,i)=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${p.name} ×${p.count}</td>
      <td>${p.co2}</td>
      <td>${p.o2}</td>
      <td>${p.light||'-'}</td>
      <td>${p.water||'-'}</td>
      <td>${p.size||'-'}</td>
      <td><button class="mini-btn" data-remove="${i}">Remove</button></td>
    `;
    tr.querySelector('[data-remove]')?.addEventListener('click', (e)=>{
      const idx = Number(e.target.getAttribute('data-remove'));
      plantMix.splice(idx,1); recalc();
    });
    tbody.appendChild(tr);
  });
}

function drawCompare(){
  const canvas = document.getElementById('compare-chart');
  if (!canvas) return;
  canvas.width = canvas.clientWidth || 500; canvas.height = 180;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0,0,canvas.width,canvas.height);
  const maxCO2 = Math.max(1,...plantMix.map(p=>p.co2));
  plantMix.forEach((p,idx)=>{
    const x = (idx/(Math.max(1,plantMix.length-1)))*canvas.width;
    const y = canvas.height - (p.co2/maxCO2)*canvas.height*0.85;
    ctx.fillStyle = '#7a9a7a';
    ctx.beginPath(); ctx.arc(x+20, y, 6, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#2d2d2d'; ctx.font = '12px sans-serif'; ctx.fillText(p.name, x+8, canvas.height-6);
  });
}

async function searchPlants(){
  const q = (document.getElementById('plant-search').value || '').trim();
  const ul = document.getElementById('search-results');
  ul.innerHTML=''; if (!q) return;
  try{
    const res = await fetch(OPENFARM_SEARCH + encodeURIComponent(q));
    const data = await res.json();
    (data.data||[]).slice(0,6).forEach(item=>{
      const a = item.attributes; const img = a.main_image_path?`https://openfarm.cc${a.main_image_path}`:`https://source.unsplash.com/400x300/?${encodeURIComponent(a.name)},plant`;
      const li = document.createElement('li');
      li.innerHTML = `<span>${a.name}</span><button class="mini-btn">Add</button>`;
      li.querySelector('button').addEventListener('click', ()=>{
        addToMix({ name:a.name, image:img, co2:estimateFromText(a.name).co2, o2:estimateFromText(a.name).o2, light:a.sun_requirements||'—', water:a.watering||'—', size:'Small', care:3 });
        setHeroPhoto(a.name);
      });
      ul.appendChild(li);
    });
  }catch{}
}

function drawSpark(id, data){
  const c = document.getElementById(id); if (!c) return;
  c.width = c.clientWidth || 300; c.height = 60; const ctx = c.getContext('2d');
  ctx.clearRect(0,0,c.width,c.height);
  if (!data || data.length===0) return;
  const max=Math.max(...data), min=Math.min(...data);
  ctx.strokeStyle = '#5a7a5a'; ctx.lineWidth=2; ctx.beginPath();
  data.forEach((v,i)=>{
    const x = (i/(data.length-1))*c.width; const y = c.height - ((v-min)/(max-min||1))*c.height;
    if (i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
  });
  ctx.stroke();
}

async function setHeroPhoto(q){
  const url = await fetchPlantImage(q);
  const el = document.getElementById('plant-hero-photo');
  el.style.background = `center/cover no-repeat url('${url}')`;
}

function debounce(fn, wait){ let t; return (...args)=>{ clearTimeout(t); t=setTimeout(()=>fn(...args), wait); } }


