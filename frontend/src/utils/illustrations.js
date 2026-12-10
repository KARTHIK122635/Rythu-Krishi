/** Simple, warm SVG illustrations for Farmer Mode recommendation cards. */
export function illustrationForCode(code) {
  if (code === "irrigate_now" || code === "irrigate_evening") {
    return `<svg width="78" height="78" viewBox="0 0 80 80" fill="none" aria-hidden="true">
      <circle cx="40" cy="40" r="36" fill="#DCEAF6"/>
      <path d="M40 16C40 16 24 35 24 46C24 54.8 31.2 62 40 62C48.8 62 56 54.8 56 46C56 35 40 16 40 16Z" fill="#1F6AA8"/>
      <path d="M33 47C33 51.4 36.2 55 40.5 55" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>
      <path d="M18 66H62" stroke="#246B39" stroke-width="4" stroke-linecap="round"/>
    </svg>`;
  }
  if (code === "wait_rain" || code === "fert_hold") {
    return `<svg width="78" height="78" viewBox="0 0 80 80" fill="none" aria-hidden="true">
      <circle cx="40" cy="40" r="36" fill="#DCEAF6"/>
      <path d="M25 44H54C58.4 44 62 40.4 62 36C62 31.9 58.9 28.5 54.9 28.1C53.3 22.3 48 18 41.7 18C34.1 18 28 24.1 28 31.7C23.5 32.3 20 36.1 20 40.8C20 42.6 22.2 44 25 44Z" fill="#1F6AA8"/>
      <path d="M30 51L27 60M41 51L38 60M52 51L49 60" stroke="#1F6AA8" stroke-width="3.5" stroke-linecap="round"/>
    </svg>`;
  }
  if (code === "fert_apply") {
    return `<svg width="78" height="78" viewBox="0 0 80 80" fill="none" aria-hidden="true">
      <circle cx="40" cy="40" r="36" fill="#FBEFD9"/>
      <rect x="24" y="25" width="32" height="36" rx="8" fill="#A4652A"/>
      <path d="M31 25L34 17H46L49 25" fill="#D59A5A"/>
      <circle cx="40" cy="43" r="9" fill="#E3F1E2"/>
      <path d="M40 49V37M40 40C40 37 43 35 46 35C46 38 43 40 40 40Z" stroke="#246B39" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`;
  }
  if (code === "check_sensor" || code === "no_data") {
    return `<svg width="78" height="78" viewBox="0 0 80 80" fill="none" aria-hidden="true">
      <circle cx="40" cy="40" r="36" fill="#F9E1DE"/>
      <path d="M40 19L61 57H19L40 19Z" fill="#B3261E"/>
      <path d="M40 33V45" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>
      <circle cx="40" cy="51.5" r="2.5" fill="#FFFFFF"/>
    </svg>`;
  }
  return `<svg width="78" height="78" viewBox="0 0 80 80" fill="none" aria-hidden="true">
    <circle cx="40" cy="40" r="36" fill="#E3F1E2"/>
    <path d="M40 60V32" stroke="#246B39" stroke-width="4" stroke-linecap="round"/>
    <path d="M40 38C40 28 49 21 59 21C59 32 51 39 40 38Z" fill="#246B39"/>
    <path d="M40 44C40 35 31 29 21 29C21 39 29 45 40 44Z" fill="#6CBF73"/>
  </svg>`;
}
