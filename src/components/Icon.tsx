import React from "react";

const P: Record<string, React.ReactNode> = {
  leaf: <><path d="M11 20A7 7 0 0 1 4 13c0-6 8-9 16-9 0 8-3 16-9 16Z"/><path d="M11 20c0-5 2-9 5-11"/></>,
  cow: <><path d="M5 8c-2 0-3-2-3-3 2 0 4 1 4 3M19 8c2 0 3-2 3-3-2 0-4 1-4 3"/><path d="M6 7c0 3 2 4 6 4s6-1 6-4"/><path d="M6 10c-1 2-1 5 0 7 1 2 3 3 6 3s5-1 6-3c1-2 1-5 0-7"/><circle cx="9.5" cy="14" r=".8" fill="currentColor"/><circle cx="14.5" cy="14" r=".8" fill="currentColor"/></>,
  bell: <><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></>,
  cal: <><rect x="3" y="4" width="18" height="18" rx="3"/><path d="M3 9h18M8 2v4M16 2v4"/></>,
  menu: <path d="M4 7h16M4 12h16M4 17h16"/>,
  chev: <path d="m9 6 6 6-6 6"/>,
  chevL: <path d="m15 6-6 6 6 6"/>,
  plus: <path d="M12 5v14M5 12h14"/>,
  check: <path d="M20 6 9 17l-5-5"/>,
  x: <path d="M18 6 6 18M6 6l12 12"/>,
  search: <><circle cx="11" cy="11" r="7"/><path d="m21 21-4-4"/></>,
  milk: <><path d="M8 2h8l-1 4H9z"/><path d="M15 6l1 5v9a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1v-9l1-5"/><path d="M8 12h8"/></>,
  drop: <path d="M12 2s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11Z"/>,
  syringe: <path d="m18 2 4 4M17 3l4 4-9 9-4 1 1-4 8-8ZM14 6l4 4"/>,
  heart: <path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11Z"/>,
  baby: <><circle cx="12" cy="6" r="3"/><path d="M8 22v-5a4 4 0 0 1 8 0v5M9 13c2 1 4 1 6 0"/></>,
  seed: <path d="M12 22V9M12 9C9 9 6 7 6 3c3 0 6 2 6 6ZM12 11c3 0 6-2 6-6-3 0-6 2-6 6Z"/>,
  flame: <path d="M12 22c4 0 7-3 7-7 0-4-3-5-3-9-3 1-4 3-4 5-1-1-1-3-1-5-3 2-6 5-6 9 0 4 3 7 7 7Z"/>,
  scissors: <><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.1 15.9M14.5 12.5 20 20M8.1 8.1 12 12"/></>,
  warn: <><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/></>,
  info: <><circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/></>,
  eye: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></>,
  crown: <path d="M3 7l4 4 5-7 5 7 4-4-2 13H5L3 7Z"/>,
  shield: <path d="M12 2 4 5v6c0 5 3.5 9 8 11 4.5-2 8-6 8-11V5l-8-3Z"/>,
  gear: <><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/></>,
  edit: <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>,
  cert: <><rect x="4" y="3" width="16" height="14" rx="2"/><path d="M8 7h8M8 11h5"/><circle cx="12" cy="18" r="3"/><path d="M10.5 20 9 23l3-1.5L15 23l-1.5-3"/></>,
  home: <><path d="M3 11l9-8 9 8M5 10v10h14V10"/></>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  note: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></>,
  refresh: <path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5"/>,
  logout: <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>,
  user: <><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></>,
  steth: <><path d="M4 3v6a5 5 0 0 0 10 0V3M4 3H2M4 3h2M12 3h-2M12 3h2"/><path d="M9 14v2a5 5 0 0 0 10 0v-1"/><circle cx="19" cy="13" r="2"/></>,
  pill: <><rect x="3" y="8" width="18" height="8" rx="4" transform="rotate(-45 12 12)"/><path d="M8.5 8.5l7 7"/></>,
  cross: <><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/></>,
  box: <><path d="M21 8 12 3 3 8v8l9 5 9-5V8Z"/><path d="M3 8l9 5 9-5M12 13v8"/></>,
  wheat: <><path d="M12 22V9"/><path d="M12 9c0-3 1.5-5 1.5-5S15 6 15 9s-1.5 5-1.5 5-1.5-2-1.5-5Z"/><path d="M12 11c-1-2-3-3-3-3s0 2.5 1.2 4.3M12 15c-1-2-3-3-3-3s0 2.5 1.2 4.3M12 11c1-2 3-3 3-3s0 2.5-1.2 4.3M12 15c1-2 3-3 3-3s0 2.5-1.2 4.3"/></>,
};

export function Icon({ name, w = 2, style }: { name: string; w?: number; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" style={style}>
      {P[name] ?? P.info}
    </svg>
  );
}
