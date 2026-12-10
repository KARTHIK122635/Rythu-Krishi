import { apiRequest, cacheGet, cacheSet } from "./api.js";

export const fetchLiveWeather = async (location, provider = "auto") => {
  const data = await apiRequest(`/api/weather/live?location=${encodeURIComponent(location)}&provider=${encodeURIComponent(provider)}`);
  cacheSet(`weather:${location}`, data);
  return data;
};

export const getCachedWeather = location => cacheGet(`weather:${location}`);
export const fetchImdClasses = () => apiRequest("/api/imd/rain-classes");
export const applyImdForecast = payload => apiRequest("/api/weather/imd", { method: "POST", body: payload });
export const fetchWeatherLocations = () => apiRequest("/api/weather/locations");
