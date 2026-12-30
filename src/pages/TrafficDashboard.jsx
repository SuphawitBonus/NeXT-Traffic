import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  ArrowRight,
  Car,
  CloudRain,
  Droplets,
  Home,
  Wind,
  AlertTriangle,
} from 'lucide-react'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer,
} from 'recharts'
import CityConstellation from '../components/CityConstellation'
import SimulatedBadge from '../components/SimulatedBadge'
import { useTheme } from '../lib/theme'
import { useApi, formatThaiDate } from '../lib/useApi'
import {
  TRAFFIC_SCORE,
  DASHBOARD_STATS,
  TRAFFIC_HOURLY,
  CCTV_CAMERAS,
  RAIL_STATIONS,
  ROAD_DATA,
} from '../data/mockData'
import './TrafficDashboard.css'

const TABS = [
  { key: 'overview', label: 'ภาพรวมจราจร' },
  { key: 'by-road', label: 'วิเคราะห์รายถนน' },
  { key: 'incidents', label: 'ตัวอย่างเหตุการณ์', count: 4 },
  { key: 'reports', label: 'ตัวอย่างรายงานจากศูนย์' },
]

const STAT_ICONS = {
  traffic: Car,
  weather: CloudRain,
  water: Droplets,
  'flood-reports': Home,
  pm25: Wind,
  accidents: AlertTriangle,
}

const LEVEL_RGB = {
  heavy: '255,157,140',
  moderate: '255,201,143',
  light: '159,230,184',
}

// Recharts takes colours as SVG attributes, so they can't follow CSS variables
const CHART_COLORS = {
  dark: { line: '#b9d7ff', grid: 'rgba(255,255,255,0.05)', tick: '#7a7a73', cursor: 'rgba(255,255,255,0.15)', dot: '#f8f8f5', dotRing: '#141413' },
  light: { line: '#2f6fdc', grid: 'rgba(20,20,19,0.06)', tick: '#85857d', cursor: 'rgba(20,20,19,0.15)', dot: '#1a1a19', dotRing: '#ffffff' },
}

const LEVEL_TEXT = { heavy: 'ติดขัด', moderate: 'ปานกลาง', light: 'คล่องตัว' }

const HERO_POINTS = [
  ...CCTV_CAMERAS.map((c) => ({
    lat: c.lat,
    lng: c.lng,
    color: LEVEL_RGB[c.trafficLevel],
    size: 3,
    label: `${c.name} · ${LEVEL_TEXT[c.trafficLevel]}`,
  })),
  ...RAIL_STATIONS.map((s) => ({ lat: s.lat, lng: s.lng, color: '185,215,255', size: 2.2, label: `${s.line} ${s.name}` })),
]

const INCIDENTS = [
  {
    type: 'อุบัติเหตุ',
    location: 'ถ.สุขุมวิท ซ.33 ขาเข้า',
    time: '5 นาทีก่อน',
    severity: 'danger',
    desc: 'รถชน 2 คัน กีดขวาง 1 ช่องจราจร ตำรวจกำลังจัดการ',
  },
  {
    type: 'รถเสีย',
    location: 'ทางด่วนศรีรัช ขาออก กม.12',
    time: '15 นาทีก่อน',
    severity: 'warning',
    desc: 'รถบรรทุกจอดเสียไหล่ทาง กระทบ 1 ช่องจราจร',
  },
  {
    type: 'น้ำท่วม',
    location: 'ถ.พหลโยธิน แยกเกษตร',
    time: '30 นาทีก่อน',
    severity: 'danger',
    desc: 'น้ำท่วมขังสูง 20 ซม. หลังฝนตกหนัก รถผ่านได้ช้า',
  },
  {
    type: 'ก่อสร้าง',
    location: 'ถ.เพชรบุรีตัดใหม่',
    time: '2 ชม.ก่อน',
    severity: 'info',
    desc: 'ปิดช่องจราจร 2 ช่อง สำหรับงานก่อสร้างรถไฟฟ้า',
  },
]

const REPORTS = [
  { time: '00:15', text: 'สภาพจราจรทั่วกรุงเทพฯ คล่องตัวดี ยกเว้นถนนสุขุมวิทขาเข้ามีอุบัติเหตุเล็กน้อย' },
  { time: '23:45', text: 'ฝนตกหนักบริเวณเขตจตุจักร-บางซื่อ น้ำท่วมขังบางจุด ระวังเส้นทาง' },
  { time: '23:00', text: 'ทางด่วนศรีรัชขาออก มีรถบรรทุกจอดเสียไหล่ทาง ไม่กีดขวาง' },
  { time: '22:30', text: 'ปิดการจราจรชั่วคราว ถ.ราชดำเนิน สำหรับกิจกรรมพิเศษ เปิดใช้ปกติ 05:00 น.' },
]

function getTrafficColor(score) {
  if (score >= 70) return 'var(--accent-green)'
  if (score >= 40) return 'var(--accent-orange)'
  return 'var(--accent-red)'
}

function getStatusColor(status) {
  switch (status) {
    case 'ok': return 'var(--accent-green)'
    case 'warning': return 'var(--accent-orange)'
    case 'danger': return 'var(--accent-red)'
    default: return 'var(--text-muted)'
  }
}

function CustomTooltip({ active, payload, label }) {
  if (active && payload && payload.length) {
    return (
      <div className="chart-tooltip">
        <p className="chart-tooltip-label">{label}</p>
        <p className="chart-tooltip-value">
          ดัชนี <strong style={{ color: getTrafficColor(payload[0].value) }}>
            {payload[0].value}
          </strong>/100
        </p>
      </div>
    )
  }
  return null
}

function StatCard({ stat, index }) {
  const Icon = STAT_ICONS[stat.id] || Car
  const props = {
    className: `card-stat animate-fadeInUp ${stat.detailPath ? 'stat-link' : ''}`,
    style: { animationDelay: `${index * 60}ms` },
  }
  const content = (
    <>
      <div className="stat-header">
        <div className="stat-icon">
          <Icon size={16} strokeWidth={1.6} />
        </div>
        <div className="stat-status" style={{ color: getStatusColor(stat.status) }} />
        {stat.detailPath && (
          <span className="stat-detail-link">
            <ArrowUpRight size={16} />
          </span>
        )}
      </div>
      <span className="stat-title">{stat.title}</span>
      <span className="stat-value">{stat.value}</span>
      {stat.note && <span className="text-xs text-muted">{stat.note}</span>}
    </>
  )
  return stat.detailPath ? <Link to={stat.detailPath} {...props}>{content}</Link> : <div {...props}>{content}</div>
}

// A failed source says so; it never falls back to an invented value
function realStat(api, base, describe) {
  if (api.data) return { ...base, ...describe(api.data) }
  return api.status === 'loading'
    ? { ...base, value: 'กำลังโหลด…' }
    : { ...base, value: 'ดึงข้อมูลไม่ได้', note: 'ลองเปิดหน้านี้ใหม่อีกครั้ง' }
}

const AIR_STATUS = { 'very-good': 'ok', good: 'ok', moderate: 'warning', 'unhealthy-start': 'warning', unhealthy: 'danger' }

function RealStats() {
  const weather = useApi('/api/weather')
  const air = useApi('/api/air')
  const water = useApi('/api/water')

  const stats = [
    realStat(weather, { id: 'weather', title: 'อากาศใจกลางกรุงเทพฯ' }, (d) => ({
      value: [`${d.temperature}°C`, d.label].filter(Boolean).join(' '),
      status: d.code >= 95 || d.code === 65 || d.code === 82 ? 'danger' : d.code >= 51 ? 'warning' : 'ok',
      note: (
        <>
          ค่าประมาณจาก <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a> · {formatThaiDate(d.time, true)}
        </>
      ),
    })),
    realStat(air, { id: 'pm25', title: 'ฝุ่น PM2.5 เฉลี่ย 24 ชม.' }, ({ summary: s }) => ({
      value: `${Math.round(s.medianPm25)} µg/m³ ${s.label}`,
      status: AIR_STATUS[s.level],
      note: `ค่ากลางของ ${s.total} สถานี Air4Thai · ${formatThaiDate(s.latestMeasurement, true)}`,
    })),
    realStat(water, { id: 'water', title: 'แม่น้ำและคลอง กทม. และปริมณฑล', detailPath: '/water-forecast' }, ({ summary: s }) => ({
      value: s.overflow ? `ล้นตลิ่ง ${s.overflow} สถานี` : 'ไม่มีสถานีล้นตลิ่ง',
      status: s.overflow ? 'danger' : s.watch ? 'warning' : 'ok',
      note: `จาก ${s.total} สถานี ThaiWater · ${formatThaiDate(s.latestMeasurement, true)}`,
    })),
  ]

  return (
    <div className="dashboard-stats-grid">
      {stats.map((stat, i) => <StatCard key={stat.id} stat={stat} index={i} />)}
    </div>
  )
}

export default function TrafficDashboard() {
  const [activeTab, setActiveTab] = useState('overview')

  const chartData = useMemo(() => TRAFFIC_HOURLY, [])
  const { theme } = useTheme()
  const chart = CHART_COLORS[theme]

  return (
    <>
      <section className="dash-hero theme-dark">
        <CityConstellation points={HERO_POINTS} />
        <div className="dash-hero-content">
          <div className="dash-hero-meta animate-fadeIn">
            <SimulatedBadge />
            <span className="text-sm text-muted">ไม่ใช่สภาพจราจรตอนนี้</span>
          </div>
          <h1 className="dash-hero-title animate-fadeInUp">
            ตัวอย่างภาพรวมเมือง
            <br />
            การจราจร<span className="text-gradient">{TRAFFIC_SCORE.label}</span>
          </h1>
          <p className="dash-hero-desc animate-fadeInUp" style={{ animationDelay: '120ms' }}>
            {TRAFFIC_SCORE.description} ดัชนีการระบายรถทั้งเมือง{' '}
            <strong>{TRAFFIC_SCORE.score}</strong>/{TRAFFIC_SCORE.max} ถนนสีแดง {TRAFFIC_SCORE.redPercent}%
          </p>
          <div className="dash-hero-actions animate-fadeInUp" style={{ animationDelay: '220ms' }}>
            <Link to="/map" className="btn btn-primary">
              เปิดแผนที่จราจร
              <ArrowRight size={16} />
            </Link>
            <Link to="/camera-ai" className="btn btn-outline">
              ดูกล้องสด
            </Link>
          </div>
        </div>
        <div className="dash-hero-legend">
          <span><i style={{ background: 'var(--accent-red)' }} />ติดขัด</span>
          <span><i style={{ background: 'var(--accent-orange)' }} />ปานกลาง</span>
          <span><i style={{ background: 'var(--accent-green)' }} />คล่องตัว</span>
          <span><i style={{ background: 'var(--accent-blue)' }} />สถานีรถไฟฟ้า</span>
        </div>
      </section>

      <div className="page-body p-xl">
        <div className="section-eyebrow">ข้อมูลจริงล่าสุด</div>
        <RealStats />

        <div className="callout mt-xl mb-base">
          <SimulatedBadge />
          <span>
            ตั้งแต่ตรงนี้ลงไปเป็นตัวเลขและเหตุการณ์สมมติ อย่าใช้ตัดสินใจเดินทาง
            อยากรู้ว่าถนนเป็นอย่างไรจริง ๆ ให้ดู <Link to="/camera-ai">กล้องสด</Link>
          </span>
        </div>

        <div className="dashboard-stats-grid">
          {DASHBOARD_STATS.map((stat, i) => <StatCard key={stat.id} stat={stat} index={i} />)}
        </div>

        <div className="dash-tabs-row">
          <div className="tabs">
            {TABS.map((tab) => (
              <button
                key={tab.key}
                className={`tab-item ${activeTab === tab.key ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.key)}
              >
                {tab.label}
                {tab.count != null && <span className="tab-count">{tab.count}</span>}
              </button>
            ))}
          </div>
        </div>

        {activeTab === 'overview' && (
          <div className="animate-fadeIn dash-overview">
            <div className="card">
              <div className="flex items-center justify-between gap-md flex-wrap">
                <h3>ภาพรวมการจราจร</h3>
                <SimulatedBadge />
              </div>

              <div className="traffic-gauge">
                <div className="gauge-score">
                  <span className="score-value">{TRAFFIC_SCORE.score}</span>
                  <span className="score-max">/ {TRAFFIC_SCORE.max}</span>
                </div>

                <div className="gauge-bar-container">
                  <div className="text-xs text-secondary">ดัชนีการระบายรถ</div>
                  <div className="gauge-bar">
                    <div className="gauge-indicator" style={{ left: `${TRAFFIC_SCORE.score}%` }} />
                  </div>
                  <div className="gauge-labels">
                    <span>หนาแน่น</span>
                    <span>ปานกลาง</span>
                    <span>คล่องตัว</span>
                  </div>
                </div>

                <div className="gauge-result">
                  <div className="result-label" style={{ color: getTrafficColor(TRAFFIC_SCORE.score) }}>
                    {TRAFFIC_SCORE.label}
                  </div>
                  <div className="result-desc">{TRAFFIC_SCORE.description}</div>
                  <div
                    className="result-change"
                    style={{
                      color: TRAFFIC_SCORE.changeDirection === 'up'
                        ? 'var(--accent-green)'
                        : 'var(--accent-red)',
                    }}
                  >
                    {TRAFFIC_SCORE.changeDirection === 'up' ? '↑' : '↓'} ดีขึ้น {TRAFFIC_SCORE.changeFromLastHour}
                  </div>
                </div>
              </div>

              <p className="traffic-note">
                ยังไม่มีแหล่งข้อมูลความเร็วรถ ดัชนีนี้เป็นตัวเลขสมมติ ไม่ได้คำนวณจากกล้องหรือเซนเซอร์
              </p>
            </div>

            <div className="card">
              <div className="flex items-center justify-between gap-md flex-wrap mb-md">
                <h3>ดัชนีการระบายรถรายชั่วโมง</h3>
                <SimulatedBadge />
              </div>
              <p className="text-sm text-muted mb-md">ตัวอย่างหนึ่งวัน · ยิ่งสูงยิ่งคล่องตัว</p>
              <div style={{ width: '100%', height: 280 }}>
                <ResponsiveContainer>
                  <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="trafficGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={chart.line} stopOpacity={0.28} />
                        <stop offset="100%" stopColor={chart.line} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke={chart.grid} vertical={false} />
                    <XAxis
                      dataKey="hour"
                      tick={{ fill: chart.tick, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      interval={2}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fill: chart.tick, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<CustomTooltip />} cursor={{ stroke: chart.cursor }} />
                    <Area
                      type="monotone"
                      dataKey="score"
                      stroke={chart.line}
                      strokeWidth={1.75}
                      fill="url(#trafficGrad)"
                      dot={false}
                      activeDot={{ r: 4, fill: chart.dot, stroke: chart.dotRing, strokeWidth: 2 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'by-road' && (
          <div className="animate-fadeIn">
            <div className="card">
              <div className="flex items-center justify-between gap-md flex-wrap mb-md">
                <h3>วิเคราะห์สภาพจราจรรายถนน</h3>
                <SimulatedBadge />
              </div>
              <div className="road-table">
                <div className="road-table-header">
                  <span>ถนน</span>
                  <span>ดัชนี</span>
                  <span>สถานะ</span>
                  <span>ยานพาหนะ/ชม.</span>
                  <span>ระดับ</span>
                </div>
                {ROAD_DATA.map((road) => (
                  <div key={road.name} className="road-table-row">
                    <span className="fw-medium">{road.name}</span>
                    <span className="font-mono">{road.score}</span>
                    <span>
                      <span className={`badge ${road.score >= 60 ? 'badge-green' : road.score >= 40 ? 'badge-orange' : 'badge-red'}`}>
                        {road.status}
                      </span>
                    </span>
                    <span className="font-mono text-secondary">{road.vehicles.toLocaleString()}</span>
                    <span className="road-mini-bar">
                      <span
                        className="road-mini-bar-fill"
                        style={{ width: `${road.score}%`, background: getTrafficColor(road.score) }}
                      />
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'incidents' && (
          <div className="animate-fadeIn incidents-grid">
            {INCIDENTS.map((incident, i) => (
              <div
                key={i}
                className="card incident-card animate-fadeInUp"
                style={{ animationDelay: `${i * 80}ms` }}
              >
                <div className="flex items-center justify-between mb-md">
                  <span className="flex items-center gap-sm">
                    <span className={`badge badge-${incident.severity === 'danger' ? 'red' : incident.severity === 'warning' ? 'orange' : 'blue'}`}>
                      {incident.type}
                    </span>
                    <SimulatedBadge />
                  </span>
                  <span className="text-xs text-muted">{incident.time}</span>
                </div>
                <p className="incident-location">{incident.location}</p>
                <p className="text-sm text-secondary">{incident.desc}</p>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'reports' && (
          <div className="animate-fadeIn">
            <div className="card">
              <div className="flex items-center justify-between gap-md flex-wrap mb-md">
                <h3>ตัวอย่างรายงานจากศูนย์ควบคุมจราจร</h3>
                <SimulatedBadge />
              </div>
              <p className="text-sm text-muted mb-md">ข้อความสมมติ ไม่ได้มาจาก กทม. หรือหน่วยงานใด</p>
              <ol className="reports-list">
                {REPORTS.map((report, i) => (
                  <li key={i} className="report-item animate-fadeInUp" style={{ animationDelay: `${i * 60}ms` }}>
                    <span className="report-time font-mono">{report.time}</span>
                    <span className="report-text">{report.text}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
