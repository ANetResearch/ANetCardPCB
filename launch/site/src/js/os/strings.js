// What stands on the display of the first screen. English on every page: the display speaks English, the page around it the
// reader's language. What is said about it to a screen reader comes from the page (data.live, data.os); SAY holds the English
// of those keys, for a page that has not got them yet.
export const T = {
  menu: ['Diary', 'Friends', 'Play', 'Color'],
  diary: { title: 'Diary', count: '{n} pages', today: 'Today, {time}', written: 'Written', example: 'An example', listen: 'A Listen', stop: 'A Stop', times: ['21:12', '07:58', '19:20', '22:31'] },
  // Lea and the last loaf of the bakery; the answers follow the replies
  friends: {
    name: 'Lea', asks: 'The bakery had one rye left. It’s yours.', choose: 'Choose', send: 'A Send', sent: 'Delivered', back: 'B Back',
    replies: ['On my way.', 'Halves?', 'You’re the best.'],
    answers: ['Kettle’s on.', 'Halves. The big one is yours.', 'I know. Butter’s out.'],
  },
  colour: { title: 'Color', names: { cream: 'Cream', 'two-tone': 'Two-tone', 'lilac-grey': 'Lilac gray', smoke: 'Smoke' } },
  volume: 'Volume',
  talk: { hint: 'Let go to write', left: '{n} s left', example: 'No microphone: an example' },
  asking: 'Your browser asks for the microphone.',
  ready: { word: 'HOLD A', hint: 'and talk.', coming: 'Talk already. Listening is on its way.' },
  writing: { word: 'WRITING', coming: 'Listening is on its way.' },
  nothing: { line: 'I did not catch that.', again: 'Once more?' },
  thanks: ['THANK', 'YOU'],
  game: {
    title: 'Small things', walk: 'Walk', jump: 'A Jump', turn: 'Your turn.', paused: 'PAUSED', on: 'A Go on', leave: 'Select Leave',
    best: 'Best day: {n}', next: 'A Tomorrow',
    day: '{N} small things today.', one: 'One small thing today.', none: 'A quiet day. That counts, too.',
  },
};

// the clock of the display, and its date
const DAYS = 'Sun Mon Tue Wed Thu Fri Sat'.split(' '), MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
export const hhmm = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
export const weekday = (n) => DAYS[((n % 7) + 7) % 7];
export const dayText = (d) => `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;

const NUMBERS = 'no one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ');
export const word = (n) => NUMBERS[n] ?? (n < 30 ? `twenty-${NUMBERS[n - 20]}` : String(n));
export const dayLine = (n) => (n === 0 ? T.game.none : n === 1 ? T.game.one : T.game.day.replace('{N}', word(n).replace(/^./, (c) => c.toUpperCase())));

// Said by the screen reader, in the reader's language where the page has the key (a11y.live, a11y.os).
export const SAY = {
  osOn: 'Card on. It is {time}.', osOff: 'Card off.', osSleep: 'Display off. Any key wakes it.', osClock: 'Clock: {time}.',
  osMenu: 'Menu. {name}, {n} of {count}.', osDiary: 'Diary. {title}, {time}. {n} of {count}.', osPage: '{title}, {time}. {text}',
  osPlays: 'Your recording is playing.', osFriends: 'Lea writes: {text}', osReply: 'Your reply: {text} {n} of {count}.', osSent: 'Sent: {text}',
  osGame: 'Small things, a little game. The cross key walks, A jumps, Start pauses, Select leaves.', osPaused: 'Paused.', osGoesOn: 'The game goes on.',
  osDay: 'The day is over. Small things found: {n}. A begins the next day.', osVolume: 'Volume {n} of 10.', osMuted: 'Muted.',
  osAsks: 'Your browser asks for the microphone.', osReady: 'Hold A and talk.', osWriting: 'Writing.', osNothing: 'I did not catch that. Once more?',
  osExample: 'No microphone here, so the card writes an example.',
  listening: 'Listening. Let go to write it down.', written: 'Written on the display: {title}. {line}', cancelled: 'Cancelled. Nothing was written.', colour: 'Color: {name}.',
};

export const fill = (s, o) => String(s ?? '').replace(/\{(\w+)\}/g, (_, k) => (o[k] ?? ''));
