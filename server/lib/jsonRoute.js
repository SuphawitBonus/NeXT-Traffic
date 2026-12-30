// GET handler for a cached external source: the CDN absorbs traffic, errors are never cached
export function jsonRoute(name, get, maxAgeSec) {
  return async function GET() {
    try {
      return new Response(JSON.stringify(await get()), {
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': `public, max-age=0, s-maxage=${maxAgeSec}, stale-while-revalidate=3600`,
        },
      })
    } catch (err) {
      console.error(`[${name}]`, err?.message)
      return new Response(
        JSON.stringify({ error: 'ดึงข้อมูลจากแหล่งข้อมูลภายนอกไม่สำเร็จ ลองใหม่อีกครั้ง' }),
        { status: 502, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } },
      )
    }
  }
}
