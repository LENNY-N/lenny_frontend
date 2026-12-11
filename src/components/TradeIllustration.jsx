const illustrations = {
  Plumbing: (
    <>
      <path fill="#81b4b3" d="M19 38h18q5-7 15-4h13q19 0 19 19H70q0-7-8-7H52q-9 8-17 2H19z"/>
      <path fill="#eee6cf" d="M15 33h8v21h-8zM40 23h8v10h-8zM68 51h18v6H68z"/>
      <path fill="#de815b" d="M29 18h30v6H29z"/>
      <circle cx="44" cy="21" r="5" fill="#f0b568"/>
      <path d="M29 41h6m21-3h9M76 42q3 2 3 5"/>
      <path className="trade-drop" fill="#76bad1" d="M77 61q-10 12 0 13 10-1 0-13Z"/>
    </>
  ),
  Electrical: (
    <>
      <path className="trade-rays" d="M50 5v5M20 14l6 6M80 14l-6 6M13 37h8m58 0h8M20 60l6-6m54 6-6-6"/>
      <path fill="#f4c264" d="M40 56c0-8-12-9-12-21a22 22 0 0 1 44 0c0 12-12 13-12 21Z"/>
      <path d="M47 56l-6-22 9 6 9-6-6 22M35 31q2-8 10-10" />
      <path fill="#92b5a6" d="M40 56h20v11l-6 6h-8l-6-6z"/>
      <path d="M41 62l18-2m-18 7 18-2"/>
    </>
  ),
  Cleaning: (
    <>
      <path fill="#86bcac" d="M26 72V49q0-9 10-14v-9h13v8q10 12 10 25v13z"/>
      <path fill="#f7efda" d="M23 15h22l8 6-4 6H35l-5-5h-7zM26 49h30l3 15H26z"/>
      <path d="M31 24l-6 11m11 21h11"/>
      <path fill="#eab065" d="M56 58q9-7 21-2l8 7-6 9H51z"/>
      <path d="M63 62h1m6 4h1m5-6h1"/>
      <path className="trade-rays" fill="#f3cd73" d="M71 15q1 11 11 12-10 1-11 12-1-11-11-12 10-1 11-12zM86 8v8m-4-4h8M13 23v8m-4-4h8"/>
    </>
  ),
  Carpentry: (
    <>
      <path fill="#edbb80" d="M12 59h76v13H12z"/>
      <path d="M18 64h10q6 6 12 1t18 0h12m6 0h6M29 71v-3"/>
      <g transform="rotate(34 52 39)">
        <path fill="#da8158" d="M46 22h11v43H46z"/>
        <path fill="#88aaa9" d="M30 13h9v3h5v-4h17q11 1 16 13l-14-4-6 6H44v-5h-5v3h-9z"/>
        <path d="M51 34v19"/>
      </g>
      <path d="M23 48v11m-4-11h8"/>
    </>
  ),
  "Appliance Repair": (
    <>
      <rect x="23" y="10" width="54" height="62" rx="4" fill="#f4ecd9"/>
      <path fill="#a1c2ba" d="M23 24h54V14q0-4-4-4H27q-4 0-4 4Z"/>
      <path d="M29 17h12m25 0h4"/>
      <circle cx="54" cy="17" r="3" fill="#edac5b"/>
      <circle cx="50" cy="47" r="19" fill="#a1c2ba"/>
      <circle cx="50" cy="47" r="14" fill="#f7f2de"/>
      <path className="trade-drum" fill="#75aac1" d="M36 47q6-5 14 0t14 0a14 14 0 0 1-28 0Z"/>
    </>
  ),
  Painting: (
    <>
      <path fill="#e49b72" stroke="none" d="M19 32h50v24l-5-5-6 9-8-5-6 4-7-6-11 6-7-4Z"/>
      <path d="M66 23h11q6 0 6 6v6L47 48v9"/>
      <rect x="16" y="14" width="55" height="18" rx="5" fill="#e68c63"/>
      <path d="M24 19h30M20 39v8m12-12v6" stroke="#fff1d9"/>
      <rect x="41" y="53" width="12" height="21" rx="4" fill="#80b9ac"/>
    </>
  ),
};

export const trades = Object.keys(illustrations);

export default function TradeIllustration({ name }) {
  return (
    <svg className="trade-art" aria-hidden="true" viewBox="0 0 100 84" fill="none"
      stroke="#203e37" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="50" cy="75" rx="33" ry="3" stroke="none" fill="currentColor" opacity=".13" />
      <g className="trade-tool">{illustrations[name]}</g>
    </svg>
  );
}
