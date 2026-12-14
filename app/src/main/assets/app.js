const API = "https://api.open-meteo.com/v1/forecast";
const GEOCODING = "https://geocoding-api.open-meteo.com/v1/search";
const $ = (id) => document.getElementById(id);
let place = { name: "رشت", latitude: 37.2808, longitude: 49.5832, country: "ایران" };
let weather = null;
const faNumber = (value) => Number(value).toLocaleString("fa-IR");
const round = (value) => Math.round(Number(value));
const celsius = (value) => `${faNumber(round(value))}°`;
const weatherInfo = (code, isDay = true) => {
  if (code === 0) return { text: "آسمان صاف", icon: isDay ? "☀️" : "🌙" };
  if ([1, 2].includes(code)) return { text: code === 1 ? "کمی ابری" : "نیمه‌ابری", icon: isDay ? "🌤️" : "☁️" };
  if (code === 3) return { text: "ابری", icon: "☁️" };
  if ([45, 48].includes(code)) return { text: "مه‌آلود", icon: "🌫️" };
  if ([51, 53, 55, 56, 57].includes(code)) return { text: "نم‌نم باران", icon: "🌦️" };
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { text: "بارانی", icon: "🌧️" };
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { text: "برفی", icon: "❄️" };
  if ([95, 96, 99].includes(code)) return { text: "رعدوبرق", icon: "⛈️" };
  return { text: "وضعیت نامشخص", icon: "🌡️" };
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
  } catch (error) {
    status.textContent = error.message || "اتصال به اینترنت برقرار نیست. دوباره تلاش کنید.";
    status.classList.remove("hidden");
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
  setText("weatherIcon", info.icon);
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

$("searchButton").addEventListener("click", () => {
  $("searchPanel").classList.toggle("hidden");
  if (!$("searchPanel").classList.contains("hidden")) $("cityInput").focus();
});
$("submitSearch").addEventListener("click", searchCity);
$("cityInput").addEventListener("keydown", (event) => { if (event.key === "Enter") searchCity(); });
$("locationButton").addEventListener("click", locateMe);
$("refreshButton").addEventListener("click", loadWeather);
loadWeather();
