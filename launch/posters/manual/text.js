// Copy of the booklet. Written separately in each language; every claim is a row of brief/facts.md.
// "|" breaks the line, in headings and in text. Callout numbers on the drawings refer to the lists below.
const TEXT = {
  zh: {
    run: '使用说明书', product: 'ANet Card 终端',
    note: {
      draw: '线图由三维设计数据渲染而成。|产品处于开发阶段，外观与规格以实物为准。',
      screen: '线图由三维设计数据渲染而成，屏幕画面按固件 0.6.2 重绘。|产品处于开发阶段，外观与规格以实物为准。',
      plain: '产品处于开发阶段，外观与规格以实物为准。',
    },
    p1: {
      slot: '按 A 开始', h: '使用说明书', sub: '怎样存下一段声音',
      meta: ['ANet Card 终端', '第四代设计 · 主板 R30 · 外壳 E4'], read: '请在饭桌边阅读。', count: '共 8 页',
    },
    p2: {
      h: '各部名称', lead: '先认识一下它。五面视图按设计数据绘制，比例一致。',
      parts: ['屏幕 1.47 英寸', '灯，正面共六颗', '十字键：选择', 'A 键：记录、确认', 'B 键：稍后、停止', 'SELECT · START',
        '喇叭', '耳机插座 3.5 mm', 'TF 卡槽：录音存在这里', 'USB-C：充电', '电源拨钮 OFF / ON', '侧滚轮：可转动、按压', '麦克风，共两只'],
    },
    p3: {
      h: '怎样存下一段声音', lead: '录音不需要网络。只用一个 A 键。',
      steps: [
        ['轻按 A，|紧接着按住。', '中间别停，第二下按住|约半秒，记录就开始。|松开手，也一直在录。'],
        ['慢慢讲。', '屏幕显示“记录”|和走动的时间。|屏幕熄着时不会亮起。'],
        ['讲完，|再来一遍。', '照样轻按，再按住，|记录结束，WAV 文件|写进 TF 卡。'],
      ],
      tap: '轻按', hold: '按住', free: '松开手，照样在录',
      hint: ['提示', '按下之前，先跟对方说一声“我想把这段录下来”。'],
      off: ['关着机也行', '拨钮在 OFF 时，长按 A 或 B，直接开机录音。|这是第四代硬件的设计。'],
      net: ['要不要网络', [['不需要网络', '录音、存进 TF 卡、用卡片的热点在手机上播放和下载。'],
        ['需要服务', '转文字与摘要。配置密钥后，录音会自动上传转写（见第 7 页）。']]],
    },
    p4: {
      h: '问什么', lead: '不知道从哪儿问起？|从这十二个开始。问过的，打个勾。',
      q: ['我的名字是谁起的？为什么叫这个？', '您小时候住的地方，门口是什么样子？', '上学的时候，您的外号叫什么？',
        '第一次领工资，您买了什么？', '年轻时常唱的歌，能唱两句吗？', '您俩是怎么认识的？谁先开的口？',
        '我出生那天，天气怎么样？', '我小时候，哪件事最让您头疼？', '家里那道老菜，是跟谁学的？怎么做？',
        '您去过最远的地方是哪儿？怎么去的？', '这辈子，您最得意的一件事是什么？', '有没有哪句话，您想让我一直记着？'],
      tip: ['提示', '一次只问一个。|停下来的时候，别急着接话——好听的，常在停顿后面。'],
    },
    p5: {
      h: '文件在哪里', lead: '每段录音都是一个 WAV 文件，存在 TF 卡里。|任何电脑都能打开。',
      ways: [
        ['取出 TF 卡', '卡槽在上沿右侧。|把卡向里轻按一下，|它会弹出一截；|捏住取出，插进读卡器。'],
        ['用卡片自己的热点', '在“记录”页打开“录音列表”，|选最后一行“传到手机”。|卡片开启热点，显示二维码，|密码每次都是新的。|用手机扫码连上，在浏览器里|播放、下载、删除。不经过互联网。'],
      ],
      tf: 'TF 卡', push: '向里轻按', wav: 'WAV',
      hint: ['存两份', '一份在电脑里，一份放在别处。TF 卡很小，容易丢。'],
    },
    p6: {
      h: '当智能体来问', lead: '凌晨两点，它停在这里，等你拿主意。|请求到达时，屏幕亮起，灯光与振动提醒你。',
      marks: ['哪个智能体在问', '剩余时间，到期不答视为拒绝', '风险等级', '它想做什么', '选项，默认停在“拒绝”', 'A 确认 · B 稍后'],
      steps: ['看清', '用十字键选', '按 A 确认：已提交'],
      rules: ['规则', ['默认选中“拒绝”。', '卡片上最多批准中风险；高风险只能拒绝，批准请用手机或电脑。',
        '几台设备同时收到，以最先到达的有效回答为准。', '免打扰时段：不响，不亮屏。']],
    },
    p7: {
      h: '它还做不到的事', lead: '有的事它不做，有的还没做到。都写在这里。',
      head: ['如果你想……', '说明'],
      rows: [
        ['玩游戏', '它没有游戏。十字键用来选择，A 用来确认。'],
        ['知道电池能用多久', '还没有测。锂电池 62 × 30 × 3.5 mm，|USB-C 充电；续航等样机实测后再写。'],
        ['把录音变成文字', '需要你自己配置 MiniMax 开发者密钥|（中国大陆的服务），没有给普通用户的|托管服务。按住 A 的提问，也可以交给|局域网里装了 ANet Local 的 Mac。'],
        ['只存，不上传', '还做不到。配置密钥以后，TF 卡上的录音会在后台上传转写；录音与密钥没有加密。'],
        ['丢了也不怕', '做不到。录音没有加密，|谁拿到 TF 卡都能听。'],
        ['让它记住你', '目前没有跨对话的长期记忆。'],
      ],
      hint: ['存两份', '一份拷到电脑里，一份放在别处。别让 TF 卡成为唯一的一份。'],
    },
    p8: {
      h: '存档记录', lead: '存下了什么，记在这里。',
      slot: n => `存档 ${n}`, fields: ['讲的人', '讲了什么', '日期'], sign: ['记录人', '年　　月　　日'],
      back: '背面：十字光，四颗螺钉', end: '人生没有读档。|但可以存档。',
      open: '主板设计文件以 CC BY-SA 4.0 发布：github.com/ANetResearch/ANetCardPCB',
    },
  },
  en: {
    run: 'Instruction Booklet', product: 'ANet Card',
    note: {
      draw: 'Line drawings rendered from the 3D design data.|Product in development; appearance and specifications may change.',
      screen: 'Line drawings rendered from the 3D design data;<br>screens redrawn from firmware 0.6.2.|Product in development; appearance and specifications may change.',
      plain: 'Product in development; appearance and specifications may change.',
    },
    p1: {
      slot: 'PRESS A TO START', h: 'Instruction|Booklet', sub: 'How to save a voice',
      meta: ['ANet Card', 'Fourth-generation design|Board R30 · Case E4'], read: 'Best read at the kitchen table.', count: '8 pages',
    },
    p2: {
      h: 'Know your card', lead: 'Five views, drawn from the design data,|all to one scale.',
      parts: ['Screen, 1.47 in', 'Lights, six on the front', 'Cross key: choose', 'A: record, confirm', 'B: later, stop', 'SELECT, START',
        'Speaker', '3.5 mm headphone jack', 'TF (microSD) slot: recordings', 'USB-C: charging', 'Power switch, OFF / ON', 'Side wheel: turn and press', 'Microphones, two'],
    },
    p3: {
      h: 'How to save a voice', lead: 'Recording needs no network. Just the A button.',
      steps: [
        ['Tap A, then|hold it.', 'No pause; hold about half a second. Let go, and it keeps recording.'],
        ['Take your|time.', 'Screen: “Record” and a running clock. A dark screen stays dark.'],
        ['Stop the|same way.', 'Recording stops, and the WAV file goes to the TF (microSD) card.'],
      ],
      tap: 'TAP', hold: 'HOLD', free: 'STILL RECORDING',
      hint: ['HINT', 'Before you press, tell the other person: “I’d like to record this.”'],
      off: ['Even when off', 'With the switch at OFF, hold A or B to start recording at once (fourth-generation design).'],
      net: ['Network or not?', [['Without a network', 'Recording, saving to the TF card, playing and downloading on your phone over the card’s hotspot.'],
        ['Needs a service', 'Speech to text and summaries (English in development).|Once a key is set, recordings upload automatically (p. 7).']]],
    },
    p4: {
      h: 'What to ask', lead: 'Not sure where to begin? Start with these twelve,|and tick each one you’ve saved.',
      q: ['Who picked my name, and why?', 'What could you see from your front door as a kid?', 'What did they call you at school?',
        'What did you buy with your first wages?', 'Sing me a song you used to know by heart.', 'How did you two meet? Who spoke first?',
        'What was the weather like the day I was born?', 'What did I do as a kid that drove you up the wall?', 'Who taught you to cook that old family dish?|Walk me through it.',
        'What’s the farthest you’ve ever gone?|How did you get there?', 'What are you quietly proud of?', 'Is there anything you want me to always remember?'],
      tip: ['HINT', 'One question at a time. When they pause, don’t rush in.|The good part often comes after the pause.'],
    },
    p5: {
      h: 'Where the file goes', lead: 'Recordings are WAV files on the TF (microSD) card.|Any computer can open them.',
      ways: [
        ['Take the card out', 'The slot is on the top edge, at the right. Push the card in gently and it springs out a little. Pull it out and put it in a card reader.'],
        ['Use the card’s hotspot', 'On the Record page, open Recordings and choose the last row, Send to phone. The card starts its own hotspot and shows a QR code, with a new password every time. Scan it with your phone, then play, download or delete in the browser. Nothing goes over the internet.'],
      ],
      tf: 'TF card', push: 'push in', wav: 'WAV',
      hint: ['TWO COPIES', 'Keep one on a computer and one somewhere else.|TF cards are small and easy to lose.'],
    },
    p6: {
      h: 'When an agent asks', lead: '2 a.m. The card lights up and buzzes.|The agent has stopped and waits for you to decide.',
      marks: ['Which agent is asking', 'Time left; no answer means Deny', 'Risk level', 'What it wants to do', 'Options; Deny is preselected', 'A confirm · B later'],
      steps: ['Read', 'Choose', 'Press A: Submitted'],
      rules: ['RULES', ['Deny is selected by default.', 'The card approves up to medium risk. High risk can only be denied here; approve it on your phone or computer.',
        'If several devices get it, the first valid answer counts.', 'Quiet hours: no sound, no screen.']],
    },
    p7: {
      h: 'What it can’t do yet', lead: 'Some things it won’t do, and some it can’t do yet.|All of them are here.',
      head: ['If you want to…', 'What to know'],
      rows: [
        ['Play games', 'There are none. The cross key chooses; A confirms.'],
        ['Know the battery life', 'Not measured yet. It’s a 62 × 30 × 3.5 mm lithium cell, charged over USB-C. Figures come after prototype testing.'],
        ['Turn recordings into text', 'You need your own MiniMax developer key (a service in mainland China); there is no hosted service. Questions asked while holding A can also go to a Mac running ANet Local. English voice is in development.'],
        ['Keep files local only', 'Not yet. Once a key is set, recordings on the TF (microSD) card upload to that service in the background for transcription. Recordings and keys are not encrypted.'],
        ['Never lose anything', 'It can’t promise that. Recordings aren’t encrypted; anyone holding the TF card can play them.'],
        ['Have it remember you', 'It keeps no long-term memory between conversations.'],
      ],
      hint: ['TWO COPIES', 'Keep one copy on a computer and another somewhere else.'],
    },
    p8: {
      h: 'Save log', lead: 'Write down what you’ve saved.',
      slot: n => `SLOT ${n}`, fields: ['Who', 'What', 'Date'], sign: ['Kept by', 'Date'],
      back: 'Back: the cross light, four screws', end: 'You can’t reload a life.|You can save it.',
      open: 'Board design files under CC BY-SA 4.0: github.com/ANetResearch/ANetCardPCB',
    },
  },
};
