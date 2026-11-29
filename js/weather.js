/*
Student Names: Nuraiym Mukhambetova, Adil Seisagatov
Student IDs: 240116068, 240116058
Course: PED 379 — Web Programming
Section: [TO BE CONFIRMED]
Assignment: Midterm 2 Project
*/

const WEATHER_CODES = {
  0: "Clear sky",
  1: "Mainly clear",
  2: "Partly cloudy",
  3: "Cloudy",
  45: "Fog",
  48: "Fog",
  51: "Light drizzle",
  53: "Drizzle",
  55: "Heavy drizzle",
  61: "Light rain",
  63: "Rain",
  65: "Heavy rain",
  71: "Light snow",
  73: "Snow",
  75: "Heavy snow",
  80: "Rain showers",
  81: "Rain showers",
  82: "Heavy showers",
  95: "Thunderstorm"
};

export async function searchWeatherCity(city) {
  const name = city.trim();

  if (!name) {
    throw new Error("Please enter a city.");
  }

  const url = new URL(
    "https://geocoding-api.open-meteo.com/v1/search"
  );

  url.searchParams.set("name", name);
  url.searchParams.set("count", "1");
  url.searchParams.set("language", "en");
  url.searchParams.set("format", "json");

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error("Unable to search for city.");
  }

  const data = await response.json();

  if (!data.results?.length) {
    throw new Error("City not found.");
  }

  return data.results[0];
}

export async function fetchWeather(city) {
  const location = await searchWeatherCity(city);

  const url = new URL(
    "https://api.open-meteo.com/v1/forecast"
  );

  url.searchParams.set("latitude", location.latitude);
  url.searchParams.set("longitude", location.longitude);
  url.searchParams.set(
    "daily",
    "weather_code,temperature_2m_max,temperature_2m_min"
  );
  url.searchParams.set("timezone", "auto");
  url.searchParams.set("forecast_days", "16");

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error("Unable to load weather forecast.");
  }

  const data = await response.json();

  const daily = data?.daily;
  const fields = [
    daily?.time,
    daily?.weather_code,
    daily?.temperature_2m_max,
    daily?.temperature_2m_min
  ];

  if (
    fields.some(values => !Array.isArray(values) || values.length === 0) ||
    fields.some(values => values.length !== daily.time.length) ||
    daily.time.some(date =>
      typeof date !== "string" ||
      !/^\\d{4}-\\d{2}-\\d{2}$/.test(date) ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date
    ) ||
    daily.weather_code.some(code => !Number.isInteger(code) || code < 0) ||
    daily.temperature_2m_max.some(value => typeof value !== "number" || !Number.isFinite(value)) ||
    daily.temperature_2m_min.some(value => typeof value !== "number" || !Number.isFinite(value)) ||
    daily.temperature_2m_max.some((max, index) => max < daily.temperature_2m_min[index])
  ) {
    throw new Error("Invalid weather response.");
  }

  const forecast = data.daily.time.map((date, index) => {
    const code = data.daily.weather_code[index];

    return {
      date,
      code,
      description: WEATHER_CODES[code] ?? "Unknown",
      maxTemperature: data.daily.temperature_2m_max[index],
      minTemperature: data.daily.temperature_2m_min[index]
    };
  });

  return {
    city: location.name,
    country: location.country,
    forecast
  };
}

