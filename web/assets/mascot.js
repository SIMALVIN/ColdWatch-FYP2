// "Frosty" — ColdWatch's ice-cube mascot (soft glossy cube, blue star on top), drawn in SVG.
// mascot({ mood: happy|wave|worried|cool|sleep|think|wow, prop: none|thermo|phone|camera|plug|bell|magnet|fan|check, size, tint })
let uid = 0;
const INK = "#1d2b4a";
export function mascot({ mood = "happy", prop = "none", size = 160, tint = "ice" } = {}) {
  const id = "fr" + (++uid);
  // [top-left light, main, bottom shade, limb]
  const c = tint === "hot" ? ["#ffe6e9", "#ffc2c9", "#f08a97", "#f6a8b2"]
          : tint === "mint" ? ["#e6fff6", "#b6f2dc", "#6fd3ad", "#9fe8cc"]
          : ["#f2fbff", "#bfe8ff", "#86c9f2", "#a9dcfb"];
  const eyes = {
    happy:  `<path d="M70 98q8-10 16 0M114 98q8-10 16 0" stroke="${INK}" stroke-width="5.5" fill="none" stroke-linecap="round"/>`,
    wave:   `<path d="M70 98q8-10 16 0M114 98q8-10 16 0" stroke="${INK}" stroke-width="5.5" fill="none" stroke-linecap="round"/>`,
    worried:`<ellipse cx="78" cy="98" rx="6" ry="7.5" fill="${INK}"/><ellipse cx="122" cy="98" rx="6" ry="7.5" fill="${INK}"/><circle cx="80" cy="95" r="2.2" fill="#fff"/><circle cx="124" cy="95" r="2.2" fill="#fff"/><path d="M68 84l14 5M132 84l-14 5" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
    cool:   `<rect x="62" y="88" width="32" height="17" rx="8" fill="${INK}"/><rect x="106" y="88" width="32" height="17" rx="8" fill="${INK}"/><path d="M94 94h12" stroke="${INK}" stroke-width="4"/><path d="M68 93h9" stroke="#7cc4ff" stroke-width="3" stroke-linecap="round"/>`,
    sleep:  `<path d="M70 98q8 7 16 0M114 98q8 7 16 0" stroke="${INK}" stroke-width="5" fill="none" stroke-linecap="round"/><text x="150" y="62" font-family="sans-serif" font-weight="800" font-size="20" fill="#5aa9ff">z</text><text x="164" y="46" font-family="sans-serif" font-weight="800" font-size="14" fill="#5aa9ff">z</text>`,
    think:  `<ellipse cx="78" cy="97" rx="6" ry="7.5" fill="${INK}"/><ellipse cx="122" cy="97" rx="6" ry="7.5" fill="${INK}"/><circle cx="80" cy="94" r="2.2" fill="#fff"/><circle cx="124" cy="94" r="2.2" fill="#fff"/><path d="M114 82q8-5 16 0" stroke="${INK}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,
    wow:    `<ellipse cx="78" cy="96" rx="8" ry="9.5" fill="${INK}"/><ellipse cx="122" cy="96" rx="8" ry="9.5" fill="${INK}"/><circle cx="81" cy="92" r="3" fill="#fff"/><circle cx="125" cy="92" r="3" fill="#fff"/>`,
  }[mood] || "";
  const smile = `<path d="M86 114q14 18 28 0z" fill="${INK}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M93 121q7-6 14 0q-7 6-14 0z" fill="#ff7f93"/>`;
  const mouth = {
    happy: smile, wave: smile,
    worried: `<path d="M88 122q12-10 24 0" stroke="${INK}" stroke-width="5" fill="none" stroke-linecap="round"/>`,
    cool:  `<path d="M88 116q12 8 24-2" stroke="${INK}" stroke-width="5" fill="none" stroke-linecap="round"/>`,
    sleep: `<ellipse cx="100" cy="118" rx="5" ry="4" fill="${INK}"/>`,
    think: `<path d="M92 118h16" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`,
    wow:   `<ellipse cx="100" cy="119" rx="8" ry="9" fill="${INK}"/><ellipse cx="100" cy="123" rx="5" ry="3.5" fill="#ff7f93"/>`,
  }[mood] || "";
  const limb = (x1, y1, x2, y2) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="url(#${id}l)" stroke-width="15" stroke-linecap="round"/>`;
  const armL = mood === "wave"
    ? `<g>${limb(42, 112, 24, 82)}<animateTransform attributeName="transform" type="rotate" values="0 42 112;-16 42 112;0 42 112" dur="1.1s" repeatCount="indefinite"/></g>`
    : limb(42, 116, 28, 134);
  const armR = limb(158, 116, 172, 132);
  const props = {
    none: "",
    thermo: `<g transform="translate(172 104)"><rect x="-6" y="-34" width="12" height="44" rx="6" fill="#fff" stroke="${INK}" stroke-width="3"/><circle cy="16" r="11" fill="#ff5d6c" stroke="${INK}" stroke-width="3"/><rect x="-2.5" y="-18" width="5" height="30" rx="2" fill="#ff5d6c"/></g>`,
    phone: `<g transform="translate(162 108) rotate(12)"><rect x="0" y="0" width="32" height="54" rx="8" fill="${INK}"/><rect x="4" y="6" width="24" height="38" rx="4" fill="#4ee6a8"/><path d="M9 25l5 5 9-10" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round"/></g>`,
    camera: `<g transform="translate(158 108)"><rect x="0" y="6" width="44" height="31" rx="8" fill="${INK}"/><rect x="11" y="0" width="16" height="9" rx="3" fill="${INK}"/><circle cx="22" cy="21" r="10" fill="#7fd8ff" stroke="#fff" stroke-width="3"/></g>`,
    plug: `<g transform="translate(160 112)"><path d="M14 40q0 26 22 30" stroke="#3b4660" stroke-width="5" fill="none" stroke-linecap="round"/><rect x="0" y="8" width="28" height="32" rx="8" fill="#fbfdff" stroke="#c9d6e6" stroke-width="2"/><rect x="5" y="12" width="6" height="22" rx="3" fill="#fff" opacity=".9"/><path d="M8 8V-4M20 8V-4" stroke="#3b4660" stroke-width="4.5" stroke-linecap="round"/></g>`,
    bell: `<g transform="translate(172 88)"><path d="M-16 20q0-30 16-30t16 30z" fill="#ffb547" stroke="${INK}" stroke-width="3"/><circle cy="24" r="5" fill="${INK}"/><path d="M-26 -6q-6 8 0 16M26 -6q6 8 0 16" stroke="#ff5d6c" stroke-width="3" fill="none" stroke-linecap="round"/></g>`,
    magnet: `<g transform="translate(160 100)"><path d="M0 0v22a16 16 0 0 0 32 0V0h-10v22a6 6 0 0 1-12 0V0z" fill="#ff5d6c" stroke="${INK}" stroke-width="3"/><rect x="0" y="0" width="10" height="8" fill="#e9eef5"/><rect x="22" y="0" width="10" height="8" fill="#e9eef5"/></g>`,
    fan: `<g transform="translate(176 108)"><circle r="22" fill="#fff" stroke="${INK}" stroke-width="3"/><g fill="#7fd8ff"><ellipse rx="6" ry="15"/><ellipse rx="6" ry="15" transform="rotate(60)"/><ellipse rx="6" ry="15" transform="rotate(120)"/><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="1.5s" repeatCount="indefinite"/></g><circle r="4" fill="${INK}"/></g>`,
    check: `<g transform="translate(176 92)"><circle r="20" fill="#4ee6a8" stroke="${INK}" stroke-width="3"/><path d="M-9 0l6 7 12-14" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`,
  }[prop] || "";
  return `<svg class="frosty" viewBox="0 0 210 210" width="${size}" height="${size}" role="img" aria-label="Frosty, the ColdWatch ice cube">
  <defs>
    <radialGradient id="${id}b" cx=".32" cy=".26" r=".95"><stop offset="0" stop-color="${c[0]}"/><stop offset=".55" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></radialGradient>
    <linearGradient id="${id}l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[3]}"/></linearGradient>
    <radialGradient id="${id}s" cx=".4" cy=".3" r=".7"><stop offset="0" stop-color="#7fd0ff"/><stop offset="1" stop-color="#2f8fe6"/></radialGradient>
    <radialGradient id="${id}h" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  </defs>
  <ellipse cx="100" cy="196" rx="54" ry="7" fill="#0b2340" opacity=".16"/>
  <g class="fr-bob">
    ${limb(78, 164, 76, 186)}${limb(122, 164, 124, 186)}
    ${armL}${armR}
    <rect x="38" y="46" width="124" height="124" rx="36" fill="url(#${id}b)"/>
    <rect x="38" y="46" width="124" height="124" rx="36" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2"/>
    <ellipse cx="74" cy="70" rx="24" ry="12" fill="url(#${id}h)" transform="rotate(-18 74 70)"/>
    <circle cx="146" cy="70" r="4" fill="#fff" opacity=".7"/>
    <ellipse cx="66" cy="114" rx="11" ry="7" fill="#ff9fb0" opacity=".7"/><ellipse cx="134" cy="114" rx="11" ry="7" fill="#ff9fb0" opacity=".7"/>
    ${eyes}${mouth}
    <path d="M100 18l7.6 14.8 16.4 2.6-11.8 11.7 2.7 16.4L100 56l-14.9 7.5 2.7-16.4-11.8-11.7 16.4-2.6z" fill="url(#${id}s)" stroke="#fff" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M94 32l4-6" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>
  </g>
  ${props}
</svg>`;
}
