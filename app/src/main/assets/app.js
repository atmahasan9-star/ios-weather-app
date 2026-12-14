const API = "https://api.open-meteo.com/v1/forecast";
const GEOCODING = "https://geocoding-api.open-meteo.com/v1/search";
const $ = (id) => document.getElementById(id);
let place = { name: "رشت", latitude: 37.2808, longitude: 49.5832, country: "ایران" };
let weather = null;
let refreshInProgress = false;
let lastSuccessfulUpdate = 0;
let soundEnabled = false;
const faNumber = (value) => Number(value).toLocaleString("fa-IR");
const round = (value) => Math.round(Number(value));
const celsius = (value) => `${faNumber(round(value))}°`;

function weatherIconSvg(code, isDay = true) {
  const sun = '<g class="sun-rays" stroke="#ffd978" stroke-width="2.5" stroke-linecap="round"><path d="M32 5v5M32 54v5M5 32h5M54 32h5M13 13l4 4M47 47l4 4M51 13l-4 4M17 47l-4 4"/></g><circle cx="32" cy="32" r="10" fill="#ffd978"/>';
  const moon = '<path d="M43 13a21 21 0 1 0 8 37A23 23 0 0 1 43 13Z" fill="#d5ddff"/><circle cx="22" cy="17" r="1.5" fill="#d5ddff"/><circle cx="13" cy="30" r="1" fill="#d5ddff"/>';
  const cloud = '<path d="M18 45h28a10 10 0 0 0 0-20 15 15 0 0 0-29-2 11 11 0 0 0 1 22Z" fill="#d7e6ff"/>';
  let contents;
  let iconClass;
  if (code === 0) {
    contents = isDay ? sun : moon;
    iconClass = isDay ? "icon-sun" : "icon-moon";
  } else if ([1, 2].includes(code)) {
    contents = `<g transform="translate(9 -9) scale(.72)">${sun}</g>${cloud}`;
    iconClass = "icon-partly-cloudy";
  } else if (code === 3) {
    contents = cloud;
    iconClass = "icon-cloudy";
  } else if ([45, 48].includes(code)) {
    contents = '<path d="M13 25h38M9 34h40M15 43h36" stroke="#d7e6ff" stroke-width="4" stroke-linecap="round"/>';
    iconClass = "icon-fog";
  } else if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) {
    contents = `${cloud}<path class="rain-lines" d="m23 49-3 7m14-7-3 7m14-7-3 7" stroke="#8fd3ff" stroke-width="3" stroke-linecap="round"/>`;
    iconClass = "icon-rain";
  } else if ([71, 73, 75, 77, 85, 86].includes(code)) {
    contents = `${cloud}<g fill="#b9e6ff"><circle cx="22" cy="53" r="2.5"/><circle cx="33" cy="57" r="2.5"/><circle cx="45" cy="52" r="2.5"/></g>`;
    iconClass = "icon-snow";
  } else if ([95, 96, 99].includes(code)) {
    contents = `${cloud}<path d="m35 43-8 12h7l-3 9 12-15h-7l4-6Z" fill="#ffd978"/>`;
    iconClass = "icon-storm";
  } else {
    contents = sun;
    iconClass = "icon-sun";
  }
  return `<svg class="weather-icon-svg ${iconClass}" viewBox="0 0 64 64" aria-hidden="true">${contents}</svg>`;
}

const weatherInfo = (code, isDay = true) => {
  if (code === 0) return { text: "آسمان صاف", icon: weatherIconSvg(code, isDay) };
  if ([1, 2].includes(code)) return { text: code === 1 ? "کمی ابری" : "نیمه‌ابری", icon: weatherIconSvg(code, isDay) };
  if (code === 3) return { text: "ابری", icon: weatherIconSvg(code, isDay) };
  if ([45, 48].includes(code)) return { text: "مه‌آلود", icon: weatherIconSvg(code, isDay) };
  if ([51, 53, 55, 56, 57].includes(code)) return { text: "نم‌نم باران", icon: weatherIconSvg(code, isDay) };
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { text: "بارانی", icon: weatherIconSvg(code, isDay) };
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { text: "برفی", icon: weatherIconSvg(code, isDay) };
  if ([95, 96, 99].includes(code)) return { text: "رعدوبرق", icon: weatherIconSvg(code, isDay) };
  return { text: "وضعیت نامشخص", icon: weatherIconSvg(code, isDay) };
};
const dayName = (date, index) => {
  if (index === 0) return "امروز";
  if (index === 1) return "فردا";
  return new Intl.DateTimeFormat("fa-IR", { weekday: "long" }).format(new Date(`${date}T12:00:00`));
};
const formatTime = (iso) => {
  if (!iso) return "--:--";
  const [hour, minute] = iso.split("T")[1].split(":");
  return `${faNumber(hour)}:${faNumber(minute)}`;
};
const setText = (id, value) => { $(id).textContent = value; };

async function loadWeather() {
  if (refreshInProgress) return;
  refreshInProgress = true;
  const status = $("statusMessage");
  status.classList.add("hidden");
  try {
    const url = new URL(API);
    url.search = new URLSearchParams({
      latitude: place.latitude,
      longitude: place.longitude,
      current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,surface_pressure,wind_speed_10m,wind_direction_10m",
      hourly: "temperature_2m,precipitation_probability,weather_code,visibility",
      daily: "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max,precipitation_sum",
      timezone: "auto",
      forecast_days: "10"
    }).toString();
    const response = await fetch(url);
    if (!response.ok) throw new Error("دریافت اطلاعات هواشناسی با خطا روبه‌رو شد.");
    weather = await response.json();
    renderWeather(weather);
    lastSuccessfulUpdate = Date.now();
  } catch (error) {
    status.textContent = error.message || "اتصال به اینترنت برقرار نیست. دوباره تلاش کنید.";
    status.classList.remove("hidden");
  } finally {
    refreshInProgress = false;
  }
}

function renderWeather(data) {
  const current = data.current;
  const daily = data.daily;
  const info = weatherInfo(current.weather_code, current.is_day === 1);
  const currentDate = current.time.slice(0, 10);
  document.body.dataset.weather = current.is_day !== 1 ? "night" :
    [61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(current.weather_code) ? "rain" :
    [1, 2, 3, 45, 48].includes(current.weather_code) ? "cloudy" : "sunny";
  setText("locationName", place.name);
  setText("dateLine", new Intl.DateTimeFormat("fa-IR", { weekday: "long", day: "numeric", month: "long" }).format(new Date(`${currentDate}T12:00:00`)));
  $("temperature").innerHTML = `${faNumber(round(current.temperature_2m))}<span>°</span>`;
  $("weatherIcon").innerHTML = info.icon;
  setText("condition", info.text);
  setText("feelsLike", `دمای احساسی ${celsius(current.apparent_temperature)}`);
  setText("high", celsius(daily.temperature_2m_max[0]));
  setText("low", celsius(daily.temperature_2m_min[0]));
  setText("humidity", faNumber(current.relative_humidity_2m));
  $("humidityMeter").style.width = `${Math.max(3, current.relative_humidity_2m)}%`;
  setText("humidityNote", current.relative_humidity_2m > 65 ? "هوای نسبتاً مرطوب" : "رطوبت نسبی هوا");
  setText("wind", faNumber(round(current.wind_speed_10m)));
  setText("windNote", `جهت باد ${faNumber(round(current.wind_direction_10m))}°`);
  $("windArrow").style.transform = `rotate(${current.wind_direction_10m}deg)`;
  const uv = daily.uv_index_max[0] ?? 0;
  setText("uv", faNumber(round(uv)));
  setText("uvNote", uv < 3 ? "کم" : uv < 6 ? "متوسط" : uv < 8 ? "زیاد" : "بسیار زیاد");
  $("uvMeter").style.width = `${Math.min(100, uv * 10)}%`;
  setText("precipitation", faNumber(Number(daily.precipitation_sum[0] || 0).toFixed(1)));
  setText("rainChance", `${faNumber(daily.precipitation_probability_max[0] || 0)}%`);
  setText("sunrise", formatTime(daily.sunrise[0]));
  setText("sunset", formatTime(daily.sunset[0]));
  const hourlyIndex = Math.max(0, data.hourly.time.findIndex((time) => time >= current.time));
  const visibility = (data.hourly.visibility[hourlyIndex] ?? 10000) / 1000;
  setText("visibility", faNumber(round(visibility)));
  setText("pressure", faNumber(round(current.surface_pressure)));
  renderHourly(data.hourly, hourlyIndex);
  renderDaily(daily);
}

function renderHourly(hourly, start) {
  const list = $("hourlyList");
  list.replaceChildren();
  for (let i = start; i < Math.min(start + 24, hourly.time.length); i++) {
    const item = document.createElement("div");
    item.className = "hour-item";
    const label = i === start ? "اکنون" : formatTime(hourly.time[i]);
    const info = weatherInfo(hourly.weather_code[i]);
    item.innerHTML = `<span>${label}</span><span class="hour-icon">${info.icon}</span><span class="hour-temp">${celsius(hourly.temperature_2m[i])}</span><span class="muted">${faNumber(hourly.precipitation_probability[i] || 0)}٪</span>`;
    list.append(item);
  }
}

function renderDaily(daily) {
  const list = $("dailyList");
  list.replaceChildren();
  const min = Math.min(...daily.temperature_2m_min);
  const max = Math.max(...daily.temperature_2m_max);
  for (let i = 0; i < daily.time.length; i++) {
    const row = document.createElement("div");
    row.className = "day-row";
    row.style.animationDelay = `${i * 35}ms`;
    const info = weatherInfo(daily.weather_code[i]);
    const left = ((daily.temperature_2m_min[i] - min) / Math.max(1, max - min)) * 65;
    const width = Math.max(12, ((daily.temperature_2m_max[i] - daily.temperature_2m_min[i]) / Math.max(1, max - min)) * 65 + 18);
    row.innerHTML = `<span class="day-name">${dayName(daily.time[i], i)}</span><span class="day-icon" aria-label="${info.text}">${info.icon}</span><span class="day-range"><strong>${celsius(daily.temperature_2m_min[i])}</strong><span class="range-track"><i style="right:${left}%;width:${width}%"></i></span><strong>${celsius(daily.temperature_2m_max[i])}</strong></span><span class="rain-prob">${faNumber(daily.precipitation_probability_max[i] || 0)}٪</span>`;
    list.append(row);
  }
}

async function searchCity() {
  const query = $("cityInput").value.trim();
  if (!query) return;
  const error = $("searchError");
  error.classList.add("hidden");
  try {
    const url = new URL(GEOCODING);
    url.search = new URLSearchParams({ name: query, count: "1", language: "fa", format: "json" }).toString();
    const response = await fetch(url);
    if (!response.ok) throw new Error("جست‌وجوی شهر با خطا روبه‌رو شد.");
    const result = await response.json();
    if (!result.results?.length) throw new Error("شهری با این نام پیدا نشد.");
    const city = result.results[0];
    place = { name: city.name, latitude: city.latitude, longitude: city.longitude, country: city.country };
    $("searchPanel").classList.add("hidden");
    await loadWeather();
    window.scrollTo({ top: 0, behavior: "smooth" });
  } catch (e) {
    error.textContent = e.message || "جست‌وجوی شهر ناموفق بود.";
    error.classList.remove("hidden");
  }
}

function locateMe() {
  if (!navigator.geolocation) {
    $("statusMessage").textContent = "موقعیت‌یابی در این دستگاه در دسترس نیست.";
    $("statusMessage").classList.remove("hidden");
    return;
  }
  navigator.geolocation.getCurrentPosition(async ({ coords }) => {
    place = { name: "موقعیت من", latitude: coords.latitude, longitude: coords.longitude };
    await loadWeather();
  }, (error) => {
    $("statusMessage").textContent = error.code === 1 ? "برای استفاده از موقعیت مکانی، دسترسی را فعال کنید." : "موقعیت مکانی دریافت نشد.";
    $("statusMessage").classList.remove("hidden");
  }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 300000 });
}

function updateSoundButton() {
  $("soundButton").setAttribute("aria-pressed", String(soundEnabled));
  $("soundButton").setAttribute("aria-label", soundEnabled ? "خاموش کردن صدای ملایم" : "فعال کردن صدای ملایم");
  $("soundIcon").innerHTML = soundEnabled
    ? '<svg class="speaker-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h4l5 4V6l-5 4H4Zm12-1a4 4 0 0 1 0 6m2-9a7 7 0 0 1 0 12"/></svg>'
    : '<svg class="speaker-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h4l5 4V6l-5 4H4Zm12 1 5 5m0-5-5 5"/></svg>';
}

function playRefreshSound() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!soundEnabled || !AudioContextClass) return;
  const context = new AudioContextClass();
  const oscillator = context.createOscillator();
  const volume = context.createGain();
  const now = context.currentTime;
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(660, now);
  oscillator.frequency.exponentialRampToValueAtTime(880, now + 0.12);
  volume.gain.setValueAtTime(0.0001, now);
  volume.gain.exponentialRampToValueAtTime(0.018, now + 0.02);
  volume.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
  oscillator.connect(volume);
  volume.connect(context.destination);
  oscillator.start(now);
  oscillator.stop(now + 0.19);
  oscillator.onended = () => context.close();
}

$("searchButton").addEventListener("click", () => {
  $("searchPanel").classList.toggle("hidden");
  if (!$("searchPanel").classList.contains("hidden")) $("cityInput").focus();
});
$("submitSearch").addEventListener("click", searchCity);
$("cityInput").addEventListener("keydown", (event) => { if (event.key === "Enter") searchCity(); });
$("locationButton").addEventListener("click", locateMe);
$("soundButton").addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  updateSoundButton();
});
$("refreshButton").addEventListener("click", () => {
  playRefreshSound();
  loadWeather();
});
window.setInterval(() => {
  if (document.visibilityState === "visible") loadWeather();
}, 15 * 60 * 1000);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && Date.now() - lastSuccessfulUpdate >= 5 * 60 * 1000) loadWeather();
});
window.addEventListener("online", loadWeather);
updateSoundButton();
loadWeather();
