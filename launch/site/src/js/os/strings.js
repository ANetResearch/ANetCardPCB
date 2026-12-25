// What stands on the display of the first screen. The display speaks English on the English, French and Spanish pages; the Chinese page has a
// table of its own (strings-zh.js), which main.js hands to speak() before the display is made. What is said about the display to a screen
// reader comes from the page (data.live, data.os); SAY holds the English of those keys, for a page that has not got them yet.
//   T        the words of the software
//   TONGUE   lang: for the pages of the firmware (screens.js);  gap: what stands between two sentences;  rate: letters a second when the display
//            writes by itself;  cut: { regular, bold }, the characters of a face of its own (screen.js), null where Inter has them all
export let TONGUE = { lang: 'en', gap: ' ', rate: 28, cut: null };
export let T = {
  menu: ['Diary', 'Friends', 'Play', 'Color'],
  diary: { title: 'Diary', count: '{n} pages', today: 'Today, {time}', written: 'Written', example: 'An example', listen: 'A Listen', stop: 'A Stop', times: ['21:12', '07:58', '19:20', '22:31'] },
  // Lea and the last loaf of the bakery; the answers follow the replies
  friends: {
    name: 'Lea', initial: 'L', asks: 'The bakery had one rye left. It’s yours.', choose: 'Choose', send: 'A Send', sent: 'Delivered', back: 'B Back',
    replies: ['On my way.', 'Halves?', 'You’re the best.'],
    answers: ['Kettle’s on.', 'Halves. The big one is yours.', 'I know. Butter’s out.'],
  },
  colour: { title: 'Color', names: { cream: 'Cream', obsidian: 'Obsidian', gauge: 'Gauge', indigo: 'Indigo', panel: 'Panel', sage: 'Sage', sand: 'Sand', 'lilac-grey': 'Lilac gray', lemon: 'Lemon' } },
  volume: 'Volume',
  talk: { hint: 'Let go to write', left: '{n} s left', example: 'No microphone: an example' },
  asking: 'Your browser asks for the microphone.',
  ready: { word: 'HOLD A', hint: 'and talk.', coming: 'Talk already. Listening is on its way.' },
  writing: { word: 'WRITING', coming: 'Listening is on its way.' },
  nothing: { line: 'I did not catch that.', again: 'Once more?' },
  thanks: ['THANK', 'YOU'],
  // the shelf of games and what stands over every game; best, units: {n} is the number
  games: {
    names: { small: 'Small things', run: 'Run', quiet: 'Quiet', palace: 'Memory palace' }, units: {},
    best: 'Best {n}', turn: 'Your turn.', paused: 'Paused', on: 'Go on', again: 'Again', shelf: 'Games',
    // the evening of "Small things": the line for the diary; all: when nothing was missed. {N} and {n}: the number as a word
    day: '{N} small things today.', all: 'All {n} small things of the day.', one: 'One small thing today.', none: 'A quiet day. That counts, too.', tomorrow: 'Tomorrow', line: (n, all) => dayLine(n, all),
  },
};

// the clock of the display, its date, and numbers in words
const DAYS = 'Sun Mon Tue Wed Thu Fri Sat'.split(' '), MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const NUMBERS = 'no one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ');
let days = {
  weekday: (n) => DAYS[n],
  date: (d) => `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`,
  word: (n) => NUMBERS[n] ?? (n < 30 ? `twenty-${NUMBERS[n - 20]}` : String(n)),
};
export const hhmm = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
export const weekday = (n) => days.weekday(((n % 7) + 7) % 7);
export const dayText = (d) => days.date(d);
export const word = (n) => days.word(n);
export const dayLine = (n, all = 0) => (n === 0 ? T.games.none : n === 1 ? T.games.one : ((n === all && T.games.all) || T.games.day).replace('{n}', word(n)).replace('{N}', word(n).replace(/^./, (c) => c.toUpperCase())));

// Said by the screen reader, in the reader's language where the page has the key (a11y.live, a11y.os).
export let SAY = {
  osOn: 'Card on. It is {time}.', osOff: 'Card off.', osSleep: 'Display off. Any key wakes it.', osClock: 'Clock: {time}.',
  osMenu: 'Menu. {name}, {n} of {count}.', osDiary: 'Diary. {title}, {time}. {n} of {count}.', osPage: '{title}, {time}. {text}',
  osPlays: 'Your recording is playing.', osFriends: 'Lea writes: {text}', osReply: 'Your reply: {text} {n} of {count}.', osSent: 'Sent: {text}',
  osShelf: 'Games. {name}, {n} of {count}. A plays it, B goes back.', osChosen: '{name}, {n} of {count}.', osPaused: 'Paused. A goes on, B leads back to the games.', osGoesOn: 'The game goes on.',
  osOver: '{name}: {n}. A begins again, B leads back to the games.', osVolume: 'Volume {n} of 10.', osMuted: 'Muted.',
  osAsks: 'Your browser asks for the microphone.', osReady: 'Hold A and talk.', osWriting: 'Writing.', osNothing: 'I did not catch that. Once more?',
  osExample: 'No microphone here, so the card writes an example.',
  listening: 'Listening. Let go to write it down.', written: 'Written on the display: {title}. {line}', cancelled: 'Cancelled. Nothing was written.', colour: 'Color: {name}.',
};

export const fill = (s, o) => String(s ?? '').replace(/\{(\w+)\}/g, (_, k) => (o[k] ?? ''));

// another language for the display: the default export of strings-zh.js. Once, before the display is made.
export function speak(table) { TONGUE = { ...TONGUE, ...table.tongue }; T = table.T; SAY = table.SAY ?? SAY; days = { ...days, ...table.days }; }
