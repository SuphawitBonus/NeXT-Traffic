// GET /api/weather — current conditions in central Bangkok from Open-Meteo
import { jsonRoute } from '../server/lib/jsonRoute.js'
import { getWeather } from '../server/sources/weather.js'

export const GET = jsonRoute('/api/weather', getWeather, 900)
