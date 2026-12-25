// The display in Chinese, for the Chinese page: the words of the firmware where it has them (firmware/main, i18n.h of ANetCard: 已送达, B 返回,
// A 播放, 12月8日 周二), and the page's own in the same tone. A chunk of its own: main.js fetches it for this page only and hands it to speak()
// (strings.js) before the display is made. The marks "pixel" and "bold" tell assets/fonts/subset-zh.py which face draws the words.
import { dayLine } from './strings.js';
import { regular, bold } from '../../assets/fonts/zh.json';

const NUMBERS = [...'零一两三四五六七八九'], TENS = [...'零一二三四五六七八九'];
const T = {
  menu: /* bold */ ['日记', '朋友', '玩一下', '颜色'] /* end */,
  diary: { title: /* bold */ '日记' /* end */, count: '{n} 页', today: /* bold */ '今天 {time}' /* end */, written: '已写好', example: '示例', listen: 'A 播放', stop: 'A 停止', times: ['21:12', '07:58', '19:20', '22:31'] },
  // the last bag of roasted chestnuts; the answers follow the replies
  friends: {
    name: /* bold */ '小雨' /* end */, initial: '雨', asks: '糖炒栗子最后一包，给你留着了。', choose: '选择', send: 'A 发送', sent: '已送达', back: 'B 返回',
    replies: ['马上到。', '一人一半？', '你最好了。'],
    answers: ['茶泡上了。', '行，大的归你。', '知道。快来，还烫手。'],
  },
  colour: { title: /* bold */ '颜色' /* end */, names: /* bold */ { cream: '米白', obsidian: '曜黑', gauge: '刻度', indigo: '靛紫', panel: '拼色', sage: '鼠尾草', sand: '砂岩', 'lilac-grey': '藕灰', lemon: '柠黄' } /* end */ },
  volume: '音量',
  talk: { hint: '松开就写下来', left: '还剩 {n} 秒', example: '没有麦克风：写一段示例' },
  asking: '浏览器在问：能不能用麦克风？',
  ready: { word: /* bold */ '按住 A' /* end */, hint: '说说今天。', coming: '可以先说，识别马上就好。' },
  writing: { word: /* bold */ '正在写' /* end */, coming: '识别马上就好。' },
  nothing: { line: '没有听清。', again: '再说一次？' },
  thanks: /* pixel */ ['谢谢', '加入'] /* end */,
  games: {
    names: /* pixel */ { small: '小事', run: '快跑', quiet: '静一静', palace: '记忆宫殿' } /* end */, units: {},
    best: /* pixel */ '最佳 {n}' /* end */, turn: /* pixel */ '来试试。' /* end */, paused: /* pixel */ '暂停' /* end */, on: /* pixel */ '继续' /* end */, again: /* pixel */ '再来' /* end */, shelf: /* pixel */ '小游戏' /* end */,
    day: '今天有{N}件小事。', all: '今天{N}件小事，一件没落下。', one: '今天有一件小事。', none: '平静的一天，也算数。', tomorrow: /* pixel */ '明天' /* end */, line: (n, all) => dayLine(n, all),
  },
};

export default {
  tongue: { lang: 'zh', gap: '', rate: 12, cut: { regular, bold } },
  T, SAY: {},                                  // what is said aloud: the Chinese page has every key
  days: {
    weekday: (n) => `周${'日一二三四五六'[n]}`,
    date: (d) => `${d.getMonth() + 1}月${d.getDate()}日 周${'日一二三四五六'[d.getDay()]}`,
    // 两件, 十二件, 二十件
    word: (n) => (n < 10 ? NUMBERS[n] : n < 100 ? `${n < 20 ? '' : TENS[Math.floor(n / 10)]}十${n % 10 ? TENS[n % 10] : ''}` : String(n)),
  },
};
