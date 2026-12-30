// Marks every on-screen spot whose numbers come from data/mockData.js or data/alerts.js
export default function SimulatedBadge({ small = false }) {
  return <span className={`badge badge-yellow ${small ? 'badge-sm' : ''}`}>ข้อมูลจำลอง</span>
}
