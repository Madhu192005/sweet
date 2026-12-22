const paths = {
  journal: 'M5 3h12a2 2 0 0 1 2 2v16H6a3 3 0 0 1-3-3V6a3 3 0 0 1 2-3ZM7 3v18m3-12h6m-6 4h4',
  pulse: 'M2 12h5l3-7 4 14 3-7h5',
  drop: 'M12 3c-2 4-7 8-7 12a7 7 0 0 0 14 0c0-4-5-8-7-12Z',
  up: 'm5 15 6-6 4 4 5-7m-6 0h6v6',
  down: 'm5 9 6 6 4-4 5 7m-6 0h6v-6',
  count: 'M8 4 6 20m11-16-2 16M3 9h18M2 15h18',
  plus: 'M12 5v14M5 12h14',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  logout: 'M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5',
  edit: 'm5 15 10-10 4 4L9 19l-5 1 1-5Zm8-8 4 4',
  trash: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  close: 'm6 6 12 12M18 6 6 18',
}
export default function Icon({ name, size = 20 }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>
}
