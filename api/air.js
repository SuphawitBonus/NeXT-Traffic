// GET /api/air — PM2.5 at Bangkok stations from Air4Thai (กรมควบคุมมลพิษ)
import { jsonRoute } from '../server/lib/jsonRoute.js'
import { getAir } from '../server/sources/air.js'

export const GET = jsonRoute('/api/air', getAir, 900)
