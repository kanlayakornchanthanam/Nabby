const base = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };

export const CalendarIcon = () => (<svg {...base}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>);
export const ChevronDown = () => (<svg {...base}><path d="m6 9 6 6 6-6" /></svg>);
export const ChevronLeft = () => (<svg {...base}><path d="m15 6-6 6 6 6" /></svg>);
export const ChevronRight = () => (<svg {...base}><path d="m9 6 6 6-6 6" /></svg>);
export const GridIcon = () => (<svg {...base} fill="currentColor" stroke="none"><rect x="3" y="3" width="8" height="8" rx="1" /><rect x="13" y="3" width="8" height="8" rx="1" /><rect x="3" y="13" width="8" height="8" rx="1" /><rect x="13" y="13" width="8" height="8" rx="1" /></svg>);
export const ListIcon = () => (<svg {...base} fill="currentColor" stroke="none"><rect x="3" y="4" width="18" height="3" rx="1" /><rect x="3" y="10.5" width="18" height="3" rx="1" /><rect x="3" y="17" width="18" height="3" rx="1" /></svg>);
export const PinIcon = () => (<svg {...base}><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></svg>);
export const Logo = () => (<svg width="26" height="26" viewBox="0 0 26 26" aria-hidden><circle cx="13" cy="13" r="12" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M13 21s6-5 6-9.2A6 6 0 0 0 7 11.8C7 16 13 21 13 21Z" fill="currentColor" /></svg>);
