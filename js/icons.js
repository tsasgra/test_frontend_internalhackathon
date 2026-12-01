/* ==========================================================
   icons.js – Thin-stroke colored line-art SVG icons matching
   the OLED minimalist finance app design
   ========================================================== */
const Icons = (() => {
  const S = (body, color = 'currentColor', size = 22) =>
    `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

  const PATHS = {
    // Categories (Expense)
    food: '<circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="2.2"/><path d="M4 5v5a2 2 0 0 0 2 2v7"/><path d="M4 5v4"/><path d="M6 5v4"/><path d="M19 5v14"/><path d="M19 5c1.5 1.5 1.5 5 0 7"/>',
    daily: '<path d="M9 3h6l1 3H8l1-3z"/><path d="M8 6h8l2 5v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-8l2-5z"/><path d="M10 13h4"/><path d="M12 11v4"/>',
    clothes: '<path d="M8 4l-5 3 2 4 3-1v10h8V10l3 1 2-4-5-3-2 2h-4L8 4z"/>',
    cosmetics: '<rect x="9" y="13" width="6" height="8" rx="1"/><path d="M10 13V8l4-3v8"/><path d="M9 17h6"/>',
    social: '<path d="M5 3l3 8a3 3 0 0 1-2.8 4H5"/><path d="M8 15v6"/><path d="M6 21h4"/><path d="M19 3l-3 8a3 3 0 0 0 2.8 4H19"/><path d="M16 15v6"/><path d="M14 21h4"/><path d="M11 4l1-1 1 1"/>',
    health: '<rect x="3" y="8" width="10" height="6" rx="3" transform="rotate(-35 8 11)"/><circle cx="17" cy="15" r="4"/><path d="M15 15h4"/>',
    education: '<rect x="4" y="3" width="13" height="18" rx="2"/><path d="M8 3v18"/><path d="M14 14l5-5 2 2-5 5-3 1 1-3z"/>',
    bills: '<path d="M4 11h10a3 3 0 0 1 3 3v1h-3v-1a1 1 0 0 0-1-1H4v-2z"/><path d="M9 7h4"/><path d="M11 7v4"/><path d="M15.5 18c0 1.4 1.5 2.5 1.5 2.5s1.5-1.1 1.5-2.5a1.5 1.5 0 0 0-3 0z"/>',
    transport: '<rect x="6" y="3" width="12" height="14" rx="3"/><path d="M6 10h12"/><circle cx="9.5" cy="13.5" r="1"/><circle cx="14.5" cy="13.5" r="1"/><path d="M8 17l-2 4"/><path d="M16 17l2 4"/><path d="M9 6h6"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M10.5 5.5h3"/><circle cx="12" cy="18" r=".8"/>',
    housing: '<path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-6h4v6"/><rect x="7.5" y="11" width="2.5" height="2.5"/>',
    club: '<polygon points="12 3 14.9 8.9 21.4 9.8 16.7 14.4 17.8 20.9 12 17.8 6.2 20.9 7.3 14.4 2.6 9.8 9.1 8.9 12 3"/>',
    shopping: '<circle cx="9" cy="19.5" r="1.5"/><circle cx="17.5" cy="19.5" r="1.5"/><path d="M3 4h2.5l2 11h11l2-8H6.5"/>',
    cafe: '<path d="M5 10h11v5a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5v-5z"/><path d="M16 11h2a2.5 2.5 0 0 1 0 5h-2"/><path d="M8 6c0-1.2 1-1.8 1-3"/><path d="M11.5 6c0-1.2 1-1.8 1-3"/><path d="M15 6c0-1.2 1-1.8 1-3"/>',
    parking: '<path d="M5 13l2-5h10l2 5"/><rect x="3.5" y="13" width="17" height="5" rx="1.5"/><circle cx="7.5" cy="15.5" r="1"/><circle cx="16.5" cy="15.5" r="1"/><path d="M5.5 18v2"/><path d="M18.5 18v2"/>',
    entertainment: '<rect x="3" y="7" width="18" height="11" rx="4"/><path d="M7.5 12.5h3"/><path d="M9 11v3"/><circle cx="15" cy="11.5" r=".8"/><circle cx="17" cy="13.5" r=".8"/>',
    debt: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18"/><path d="M7 15h4"/>',
    other: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 9h6"/><path d="M9 13h4"/>',

    // Income & Saving
    allowance: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/><path d="M18 6h3"/><path d="M19.5 4.5v3"/>',
    salary: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M3 12h18"/>',
    scholarship: '<path d="M2 9l10-5 10 5-10 5-10-5z"/><path d="M6 11v5c0 2 3 3.5 6 3.5s6-1.5 6-3.5v-5"/><path d="M22 9v6"/>',
    other_income: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v9"/><path d="M14.8 9.8c0-1.2-1.2-2-2.8-2s-2.8.8-2.8 2 1.2 1.8 2.8 2.2 2.8 1 2.8 2.2-1.2 2-2.8 2-2.8-.8-2.8-2"/>',
    saving: '<path d="M19 11c0-3.5-3.1-6-7-6-2.5 0-4.7 1.1-6 2.8L4 7v4l1.2 1.2c.4 1.6 1.5 3 3 3.8L8 19h2.5l.7-2h2.6l.7 2H17l-.2-3c1.3-1.1 2.2-2.9 2.2-5z"/><circle cx="8.5" cy="10" r=".8"/>',

    // Navigation & UI Chrome
    pencil: '<path d="M4 20l4.5-1 10-10-3.5-3.5-10 10L4 20z"/><path d="M13.5 6.5l3.5 3.5"/>',
    calendar: '<rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M8 2.5v4"/><path d="M16 2.5v4"/><path d="M3 9.5h18"/><path d="M7.5 13h2"/><path d="M11 13h2"/><path d="M14.5 13h2"/><path d="M7.5 16.5h2"/><path d="M11 16.5h2"/>',
    pie: '<path d="M12 3a9 9 0 1 0 9 9h-9V3z"/><path d="M15 3.5a9 9 0 0 1 5.5 5.5H15V3.5z"/>',
    wallet: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M5 6V5a2 2 0 0 1 2-2h10"/><path d="M15 12.5h6v3h-6a1.5 1.5 0 0 1 0-3z"/>',
    more: '<circle cx="5.5" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="18.5" cy="12" r="1.5" fill="currentColor"/>',
    scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3"/><path d="M16 4h3a1 1 0 0 1 1 1v3"/><path d="M20 16v3a1 1 0 0 1-1 1h-3"/><path d="M8 20H5a1 1 0 0 1-1-1v-3"/><rect x="7.5" y="9.5" width="9" height="6.5" rx="1.5"/><circle cx="12" cy="12.75" r="1.6"/>',
    sliders: '<path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h16"/><circle cx="9" cy="7" r="2" fill="#000"/><circle cx="15" cy="12" r="2" fill="#000"/><circle cx="10" cy="17" r="2" fill="#000"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.8-3.8"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    chevron: '<path d="M9 6l6 6-6 6"/>',
    sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/><path d="M18.5 16l.8 2.2L21.5 19l-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z"/>',
    shield: '<path d="M12 3l7.5 3v6c0 4.5-3.2 7.8-7.5 9-4.3-1.2-7.5-4.5-7.5-9V6L12 3z"/><path d="M9.5 12l2 2 3.5-4"/>',
    trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M16 7h5v5"/>',
    bot: '<rect x="4" y="7" width="16" height="12" rx="3"/><path d="M12 3v4"/><circle cx="9" cy="13" r="1.2" fill="currentColor"/><circle cx="15" cy="13" r="1.2" fill="currentColor"/><path d="M9.5 16.5h5"/>',
    vault: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 10h18"/><path d="M10 15h4"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M4.2 7.5l2.2 1.3M17.6 15.2l2.2 1.3M4.2 16.5l2.2-1.3M17.6 8.8l2.2-1.3"/>',
    tag: '<path d="M3 12V4h8l9 9-8 8-9-9z"/><circle cx="7.5" cy="8.5" r="1.2" fill="currentColor"/>',
  };

  function svg(name, color = 'currentColor', size = 22) {
    return S(PATHS[name] || PATHS.other, color, size);
  }

  return { svg, PATHS };
})();
