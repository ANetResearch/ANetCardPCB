// The signs of the page: one family, drawn as lines on a grid of 24 with a pen of 2 and round ends (styles/controls.css, .sign). Never a character of
// a font, never an emoji. Outlines of Lucide 1.96.0 (https://lucide.dev, ISC licence, in licenses.txt), each joined into one path; "smile" is our own.
// Read by the templates (template/parts.mjs, sign()) and by signs.js, which changes one shape into another.
const speaker = 'M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z';
export const SIGNS = {
  'sound-on': `${speaker}M16 9a5 5 0 0 1 0 6M19.364 18.364a9 9 0 0 0 0-12.728`,
  'sound-off': `${speaker}M16.5 14.5l5-5M16.5 9.5l5 5`,
  down: 'M6 9l6 6 6-6',
  up: 'M6 15l6-6 6 6',
  left: 'M15 18l-6-6 6-6',
  right: 'M9 18l6-6-6-6',
  check: 'M4 12l5 5L20 6',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  x: 'M6 6l12 12M18 6L6 18',
  play: 'M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z',
  pause: 'M6 3h3a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM15 3h3a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z',
  again: 'M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5',
  // the face of the logo, in three lines: the bubble, the eyes (open, and shut with joy), the mouth. The check of the form becomes the mouth
  bubble: 'M13.4 19.2H5.5A3.3 3.3 0 0 1 2.2 15.9V5.6A3.3 3.3 0 0 1 5.5 2.3h13A3.3 3.3 0 0 1 21.8 5.6v10.3a3.3 3.3 0 0 1-3.3 3.3h-.9L15.5 21.7z',
  eyes: 'M8.9 7.9v1.3M15.1 7.9v1.3',
  joy: 'M7.6 9.2l1.3-1.3 1.3 1.3M13.8 9.2l1.3-1.3 1.3 1.3',
  mouth: 'M7.6 12.9a5.6 5.6 0 0 0 8.8 0',
};
