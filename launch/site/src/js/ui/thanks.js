// Somebody has joined the list: the check leaves the key, glides to its place beside the thanks and becomes the mouth of our smiley; the bubble is
// drawn around it, the eyes come, shut with joy for a moment, and then look at the reader. At the same time the card says THANK YOU (main.js).
// Without this script, or with less motion, the smiley simply stands there (styles/signup.css).
import { SIGNS } from './signs-data.js';
import { morph } from './signs.js';
import { ms, curve, still, wait } from './time.js';

export function initThanks({ sound }) {
  addEventListener('anet:joined', async ({ detail }) => {
    sound?.play?.('joined');
    const form = detail?.form, check = form?.querySelector('.wide__done'), smile = form?.querySelector('[data-smile]');
    if (!check || !smile || still()) return;
    const [bubble, eyes, mouth] = ['bubble', 'eyes', 'mouth'].map((n) => smile.querySelector(`.smile__${n}`));
    const change = morph(mouth, 'mouth', 'check');                       // null while the code for it is not there: then nothing flies
    if (!change) return;
    const from = check.getBoundingClientRect(), to = smile.getBoundingClientRect(), soft = curve('--ease-smooth-out'), long = ms('--duration-very-slow');
    if (!from.width || !to.width) return;
    const k = from.width / to.width, colour = getComputedStyle(smile).color, pen = parseFloat(getComputedStyle(smile).strokeWidth);
    smile.style.transformOrigin = '0 0';
    smile.animate({ transform: [`translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${k})`, 'none'], strokeWidth: [2, pen] }, { duration: long, easing: soft });
    smile.animate({ color: ['#FCF6F2', colour], opacity: [1, 1] }, { duration: ms('--duration-micro'), easing: 'linear' });
    bubble.animate({ strokeDasharray: ['1 1', '1 1'], strokeDashoffset: [1, 0], opacity: [0, 1, 1] }, { duration: long, delay: ms('--duration-quick'), easing: soft, fill: 'backwards' });
    eyes.animate({ opacity: [0, 1] }, { duration: ms('--duration-quick'), delay: ms('--duration-medium'), fill: 'backwards' });
    await wait(ms('--duration-micro'));
    change('mouth', 'smooth');
    const look = morph(eyes, 'eyes', 'joy');
    await wait(long * 3);
    look?.('eyes', 'smooth');
  });
}
