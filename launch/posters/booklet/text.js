// The booklet that lies on the landing page (launch/site): the drawings and the paper of ../manual, fewer words, larger type, four languages.
// The words are those of the page in the same language (site/src/copy/*.json): gesture, names of the keys, slots. Every claim is a row of brief/facts.md.
// No notices and no addresses: the foot of the page has them. "|" breaks the line. The numbers on the drawings refer to the lists below them.
const EDITION = {
  zh: {
    run: '使用说明书', product: 'ANet Card',
    p1: { slot: '按 A 开始', h: '使用说明书', sub: '按住。说话。松开。', read: '请在饭桌边阅读。', count: '共 8 页' },
    p2: { h: '各部名称', parts: ['屏幕', '灯', '十字键：选择', 'A：说话、确认', 'B：返回、停止', 'SELECT、START', '喇叭', '耳机插孔', 'TF 卡槽', 'USB-C：充电', '电源开关', '滚轮：音量', '麦克风'] },
    p3: {
      h: '说一页日记', steps: [['按住 A。', '先按住，|再开口。'], ['说话。', '想到哪儿，|说到哪儿。'], ['松开。', '它替你|写成一页。']],
      page: ['门口的灯修好了', '开关后面松了一根线。十分钟就好。'],
      tab: '提示', tips: [['想录长一点', '轻按 A，紧接着按住。松开手，它还在录。'], ['关着机也行', '长按 A 或 B，直接开始录。']],
    },
    p4: {
      h: '问什么', lead: '想留下家人的声音，从这八个开始。',
      q: ['我的名字是谁起的？', '您小时候，门口是什么样子？', '第一次领工资，买了什么？', '您俩是怎么认识的？', '我出生那天，天气怎么样？', '家里那道老菜，怎么做？', '您去过最远的地方是哪儿？', '有哪句话，想让我一直记着？'],
      tip: ['提示', '一次只问一个。|停下来的时候，别急着接话。'],
    },
    p5: {
      h: '声音在哪里', lead: '每段录音都是一个 WAV 文件，|存在 TF 卡里，任何电脑都能打开。',
      tf: 'TF 卡', push: '向里轻按', out: '轻按一下，卡会弹出来。', tip: ['存两份', '一份在电脑里，一份放在别处。'],
    },
    p6: {
      h: '当智能体来问', lead: '凌晨两点，它停在这里，等你拿主意。',
      marks: ['哪个智能体在问', '剩余时间', '它想做什么', '拒绝，还是允许'],
      tip: ['规则', ['十字键选择，A 确认。', '默认是“拒绝”。到时不答，也是拒绝。', '高风险的事，在卡片上不能批准。']],
    },
    p7: {
      h: '用之前，先知道',
      rows: [['什么时候在听', '按下 A 之后。没有唤醒词。'], ['写成文字', '需要 Wi-Fi 和语音服务账号。|没有它们，照样可以录音。'], ['TF 卡', '录音没有加密，请收好。'], ['两张卡贴在一起', '双方都按 A，才交换便笺。|录音与日记，从不交换。'], ['玩一下', '按 START。']],
      tip: ['回去听原话', '写出来的字会有错，尤其是人名、地名。|拿不准，就听原声。'],
    },
    p8: { h: '存档记录', lead: '存下了什么，记在这里。', slot: n => `存档 ${n}`, fields: ['谁', '讲了什么', '日期'], end: '人生没有读档。|但可以存档。' },
  },
  en: {
    run: 'Instruction Booklet', product: 'ANet Card',
    p1: { slot: 'PRESS A TO START', h: 'Instruction|Booklet', sub: 'Hold. Talk. Let go.', read: 'Best read at the kitchen table.', count: '8 pages' },
    p2: { h: 'Know your card', parts: ['Screen', 'Lights', 'Cross key: choose', 'A: talk, confirm', 'B: back, stop', 'SELECT, START', 'Speaker', 'Headphone jack', 'microSD slot', 'USB-C: charging', 'Power switch', 'Roller: volume', 'Microphones'] },
    p3: {
      h: 'Keep a page', steps: [['Hold A.', 'Hold first,|then talk.'], ['Talk.', 'Any order.|Any length.'], ['Let go.', 'It writes|the page.']],
      page: ['Porch light fixed', 'Loose wire behind the switch. Ten minutes.'],
      tab: 'HINT', tips: [['For a longer story', 'Tap A, then hold it at once. Let go, and it keeps recording.'], ['Even when off', 'Hold A or B, and it starts to record.']],
    },
    p4: {
      h: 'What to ask', lead: 'To keep a voice you love, start with these.',
      q: ['Who picked my name?', 'What did you see from your front door?', 'What did your first paycheck buy?', 'How did you two meet?', 'What was the weather the day I was born?', 'How do you make that old family dish?', 'What’s the farthest you’ve ever gone?', 'What should I always remember?'],
      tip: ['HINT', 'One question at a time.|When they pause, don’t rush in.'],
    },
    p5: {
      h: 'Where it goes', lead: 'Every recording is a WAV file on the microSD|card. Any computer can open it.',
      tf: 'microSD', push: 'push in', out: 'Push it in gently, and it springs out.', tip: ['TWO COPIES', 'One on a computer, one somewhere else.'],
    },
    p6: {
      h: 'When an agent asks', lead: '2 a.m. It has stopped, and waits for you.',
      marks: ['Which agent is asking', 'Time left', 'What it wants to do', 'Deny or allow'],
      tip: ['RULES', ['Choose with the cross key, confirm with A.', 'Deny is preselected. No answer means Deny.', 'High risk cannot be allowed on the card.']],
    },
    p7: {
      h: 'Good to know',
      rows: [['When it listens', 'When you press A. There is no wake word.'], ['To write', 'Wi-Fi and a speech service account. Without them it still records.'], ['microSD card', 'Not encrypted. Keep it safe.'], ['Two cards', 'Both of you press A. Never recordings, never the diary.'], ['Play', 'Press START.']],
      tip: ['LISTEN BACK', 'What it writes can have mistakes, names above all. When in doubt, play the recording.'],
    },
    p8: { h: 'Save log', lead: 'Write down what you’ve saved.', slot: n => `SLOT ${n}`, fields: ['Who', 'What', 'Date'], end: 'You can’t reload a life.|You can save it.' },
  },
  fr: {
    run: 'Mode d’emploi', product: 'ANet Card',
    p1: { slot: 'APPUYEZ SUR A', h: 'Mode|d’emploi', sub: 'Appuyez. Racontez. Relâchez.', read: 'À lire à la table de la cuisine.', count: '8 pages' },
    p2: { h: 'La carte en détail', parts: ['Écran', 'Voyants', 'Croix : choisir', 'A : parler, valider', 'B : retour, arrêt', 'SELECT, START', 'Haut-parleur', 'Prise casque', 'Carte microSD', 'USB-C : recharge', 'Interrupteur', 'Molette : volume', 'Micros'] },
    p3: {
      h: 'Garder une page', steps: [['Appuyez.', 'Sur A,|sans relâcher.'], ['Racontez.', 'Comme cela|vous vient.'], ['Relâchez.', 'Elle écrit|la page.']],
      page: ['La lampe de l’entrée', 'Un fil desserré. Réparé.'],
      tab: 'ASTUCE', tips: [['Pour un long récit', 'Touchez A, puis maintenez aussitôt. Relâchez : elle continue.'], ['Même éteinte', 'Maintenez A ou B, et elle enregistre.']],
    },
    p4: {
      h: 'Que demander', lead: 'Pour garder une voix que l’on aime.',
      q: ['Qui a choisi mon prénom ?', 'Que voyait-on depuis ta porte ?', 'Ta première paie, pour quoi faire ?', 'Comment vous êtes-vous rencontrés ?', 'Quel temps faisait-il à ma naissance ?', 'Ta recette de toujours, tu me la dis ?', 'Ton voyage le plus lointain ?', 'Que dois-je ne jamais oublier ?'],
      tip: ['ASTUCE', 'Une question à la fois.|Laissez durer les silences.'],
    },
    p5: {
      h: 'Où va votre voix', lead: 'Chaque enregistrement est un fichier WAV sur la|carte microSD. Tout ordinateur sait l’ouvrir.',
      tf: 'microSD', push: 'appuyer', out: 'Appuyez doucement : la carte ressort.', tip: ['DEUX COPIES', 'Une sur l’ordinateur, une autre ailleurs.'],
    },
    p6: {
      h: 'Un agent demande', lead: 'Deux heures du matin. Il s’est arrêté et vous attend.',
      marks: ['Quel agent demande', 'Temps restant', 'Ce qu’il veut faire', 'Refuser ou autoriser'],
      tip: ['RÈGLES', ['Choisissez avec la croix, validez avec A.', 'Sans réponse, c’est un refus.', 'Un risque élevé ne s’autorise pas sur la carte.']],
    },
    p7: {
      h: 'Bon à savoir',
      rows: [['Quand elle écoute', 'Quand vous appuyez sur A. Pas de mot d’activation.'], ['Pour écrire', 'Le Wi-Fi et un compte de service vocal. Sans eux, elle enregistre quand même.'], ['Carte microSD', 'Non chiffrée. À garder en lieu sûr.'], ['Deux cartes', 'Chacun appuie sur A. Jamais d’enregistrements, jamais le journal.'], ['Jouer', 'Appuyez sur START.']],
      tip: ['RÉÉCOUTER', 'Le texte peut contenir des erreurs, surtout dans les noms. En cas de doute, réécoutez.'],
    },
    p8: { h: 'Sauvegardes', lead: 'Notez ici ce que vous avez gardé.', slot: n => `PAGE ${n}`, fields: ['Qui', 'Quoi', 'Date'], end: 'On ne recharge pas une vie.|On peut la sauvegarder.' },
  },
  es: {
    run: 'Manual de instrucciones', product: 'ANet Card',
    p1: { slot: 'APRIETA A', h: 'Manual de|instrucciones', sub: 'Aprieta. Habla. Suelta.', read: 'Para leer en la mesa de la cocina.', count: '8 páginas' },
    p2: { h: 'Conoce tu tarjeta', parts: ['Pantalla', 'Luces', 'Cruceta: elegir', 'A: hablar, confirmar', 'B: volver, parar', 'SELECT, START', 'Altavoz', 'Auriculares', 'Ranura microSD', 'USB-C: carga', 'Encendido', 'Rueda: volumen', 'Micrófonos'] },
    p3: {
      h: 'Guarda una página', steps: [['Aprieta.', 'La A,|sin soltar.'], ['Habla.', 'Como|te salga.'], ['Suelta.', 'Ella escribe|la página.']],
      page: ['La luz del porche', 'Era un cable suelto. Lo arreglé en diez minutos.'],
      tab: 'CONSEJO', tips: [['Para contar más', 'Toca la A y mantenla enseguida. Suelta, y sigue grabando.'], ['Aunque esté apagada', 'Mantén la A o la B, y empieza a grabar.']],
    },
    p4: {
      h: 'Qué preguntar', lead: 'Para guardar una voz querida, empieza por aquí.',
      q: ['¿Quién eligió mi nombre?', '¿Qué se veía desde tu puerta?', '¿Qué compraste con tu primer sueldo?', '¿Cómo conociste a la abuela?', '¿Qué tiempo hacía el día que nací?', '¿Cómo haces ese plato de siempre?', '¿Cuál fue tu viaje más lejano?', '¿Qué no debo olvidar nunca?'],
      tip: ['CONSEJO', 'Una pregunta cada vez.|Si hay un silencio, espera.'],
    },
    p5: {
      h: 'Dónde queda tu voz', lead: 'Cada grabación es un archivo WAV en la|tarjeta microSD. Se abre en PC y en Mac.',
      tf: 'microSD', push: 'empujar', out: 'Empújala un poco, y sale sola.', tip: ['DOS COPIAS', 'Una en casa y otra en otro sitio.'],
    },
    p6: {
      h: 'Un agente pregunta', lead: 'Las dos de la madrugada. Se ha parado y te espera.',
      marks: ['Qué agente pregunta', 'Tiempo que queda', 'Qué quiere hacer', 'Denegar o permitir'],
      tip: ['REGLAS', ['Elige con la cruceta y confirma con la A.', 'Sin respuesta, es un no.', 'Un riesgo alto no se permite en la tarjeta.']],
    },
    p7: {
      h: 'Conviene saber',
      rows: [['Cuándo escucha', 'Cuando aprietas la A. No hay palabra de activación.'], ['Para escribir', 'Wifi y una cuenta en un servicio de voz. Sin eso, también graba.'], ['Tarjeta microSD', 'Sin cifrar. Guárdala bien.'], ['Dos tarjetas', 'Los dos aprietan la A. Nunca grabaciones, nunca el diario.'], ['Jugar', 'Aprieta START.']],
      tip: ['ESCÚCHALO', 'El texto puede tener errores, sobre todo en los nombres. Si dudas, escucha la grabación.'],
    },
    p8: { h: 'Partidas guardadas', lead: 'Apunta aquí lo que has guardado.', slot: n => `HOJA ${n}`, fields: ['Quién', 'Qué', 'Fecha'], end: 'La vida no se vuelve a cargar.|Pero se puede guardar.' },
  },
};
// ../manual/manual.js knows two languages, for its letters and for the pictures of the display: French and Spanish are set like English,
// and the display speaks English there, as the firmware does.
const TONGUE = window.P.lang;
window.P = { ...window.P, lang: TONGUE === 'zh' ? 'zh' : 'en' };
const TEXT = { zh: EDITION[TONGUE], en: EDITION[TONGUE] };
