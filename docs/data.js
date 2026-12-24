// Little Panda Chinese — original learning content for overseas Chinese children.
// All example sentences, stories and rhymes below were written for this app.
const DATA = {
  pinyin: {
    initials: [
      { py: 'b', say: '波', en: 'like b in ball, but with no puff of air', ex: '爸', exPy: 'bà', exEn: 'dad' },
      { py: 'p', say: '坡', en: 'like p in pig, with a big puff of air', ex: '婆', exPy: 'pó', exEn: 'grandma' },
      { py: 'm', say: '摸', en: 'like m in mum', ex: '妈', exPy: 'mā', exEn: 'mum' },
      { py: 'f', say: '佛', en: 'like f in fish', ex: '风', exPy: 'fēng', exEn: 'wind' },
      { py: 'd', say: '德', en: 'like d in dog, but with no puff of air', ex: '大', exPy: 'dà', exEn: 'big' },
      { py: 't', say: '特', en: 'like t in tiger, with a big puff of air', ex: '天', exPy: 'tiān', exEn: 'sky / day' },
      { py: 'n', say: '呢', en: 'like n in nose', ex: '你', exPy: 'nǐ', exEn: 'you' },
      { py: 'l', say: '乐', en: 'like l in love', ex: '来', exPy: 'lái', exEn: 'come' },
      { py: 'g', say: '哥', en: 'like g in go, but with no puff of air', ex: '哥', exPy: 'gē', exEn: 'older brother' },
      { py: 'k', say: '科', en: 'like k in kite, with a big puff of air', ex: '看', exPy: 'kàn', exEn: 'look / see' },
      { py: 'h', say: '喝', en: 'like h in hello, a soft breath from the throat', ex: '好', exPy: 'hǎo', exEn: 'good' },
      { py: 'j', say: '鸡', en: 'like j in jeep, but flatter, with a smile', ex: '家', exPy: 'jiā', exEn: 'home / family' },
      { py: 'q', say: '七', en: 'like ch in cheese, but flatter, with a puff of air', ex: '去', exPy: 'qù', exEn: 'go' },
      { py: 'x', say: '西', en: 'like sh in she, but flatter, with a smile', ex: '小', exPy: 'xiǎo', exEn: 'small' },
      { py: 'zh', say: '知', en: 'like j in jump, with your tongue curled back', ex: '中', exPy: 'zhōng', exEn: 'middle' },
      { py: 'ch', say: '吃', en: 'like ch in chair, tongue curled back, with a puff of air', ex: '茶', exPy: 'chá', exEn: 'tea' },
      { py: 'sh', say: '诗', en: 'like sh in ship, with your tongue curled back', ex: '水', exPy: 'shuǐ', exEn: 'water' },
      { py: 'r', say: '日', en: 'a soft buzz, a little like r in red, tongue curled back', ex: '人', exPy: 'rén', exEn: 'person' },
      { py: 'z', say: '字', en: 'like ds in beds, tongue behind your teeth, no puff of air', ex: '早', exPy: 'zǎo', exEn: 'early / morning' },
      { py: 'c', say: '词', en: 'like ts in cats, with a puff of air', ex: '菜', exPy: 'cài', exEn: 'vegetable / dish' },
      { py: 's', say: '四', en: 'like s in sun, tongue behind your teeth', ex: '三', exPy: 'sān', exEn: 'three' },
      { py: 'y', say: '衣', en: 'like y in yes', ex: '鱼', exPy: 'yú', exEn: 'fish' },
      { py: 'w', say: '屋', en: 'like w in water', ex: '我', exPy: 'wǒ', exEn: 'I / me' }
    ],
    finals: [
      { py: 'a', say: '啊', en: 'like a in father, mouth wide open', ex: '爸', exPy: 'bà', exEn: 'dad' },
      { py: 'o', say: '哦', en: 'like o in go, lips round', ex: '婆', exPy: 'pó', exEn: 'grandma' },
      { py: 'e', say: '饿', en: 'like the uh sound in duh, from the back of the mouth', ex: '哥', exPy: 'gē', exEn: 'older brother' },
      { py: 'i', say: '衣', en: 'like ee in see, with a smile', ex: '鸡', exPy: 'jī', exEn: 'chicken' },
      { py: 'u', say: '屋', en: 'like oo in moon, lips pushed out', ex: '五', exPy: 'wǔ', exEn: 'five' },
      { py: 'ü', say: '鱼', en: 'say ee, then round your lips like oo', ex: '鱼', exPy: 'yú', exEn: 'fish' },
      { py: 'ai', say: '爱', en: 'like ai in sky — ah then ee', ex: '爱', exPy: 'ài', exEn: 'love' },
      { py: 'ei', say: '飞', en: 'like ay in day', ex: '飞', exPy: 'fēi', exEn: 'fly' },
      { py: 'ui', say: '水', en: 'like way in way, said quickly', ex: '水', exPy: 'shuǐ', exEn: 'water' },
      { py: 'ao', say: '猫', en: 'like ow in cow', ex: '猫', exPy: 'māo', exEn: 'cat' },
      { py: 'ou', say: '狗', en: 'like o in go, with a little oo at the end', ex: '狗', exPy: 'gǒu', exEn: 'dog' },
      { py: 'iu', say: '牛', en: 'like yo in yo-yo, said quickly', ex: '牛', exPy: 'niú', exEn: 'cow / ox' },
      { py: 'ie', say: '姐', en: 'like ye in yes, said quickly', ex: '姐', exPy: 'jiě', exEn: 'older sister' },
      { py: 'üe', say: '月', en: 'ü then e, like the start of yet with round lips', ex: '月', exPy: 'yuè', exEn: 'moon / month' },
      { py: 'er', say: '耳', en: 'like er in her, tongue curled back', ex: '耳', exPy: 'ěr', exEn: 'ear' },
      { py: 'an', say: '山', en: 'ah then n, like an in pan but more open', ex: '山', exPy: 'shān', exEn: 'mountain' },
      { py: 'en', say: '人', en: 'uh then n, like en in pen but softer', ex: '人', exPy: 'rén', exEn: 'person' },
      { py: 'in', say: '心', en: 'ee then n, like in in pin', ex: '心', exPy: 'xīn', exEn: 'heart' },
      { py: 'un', say: '春', en: 'oo then n, said quickly after the first sound', ex: '春', exPy: 'chūn', exEn: 'spring' },
      { py: 'ün', say: '云', en: 'ü then n, with round lips', ex: '云', exPy: 'yún', exEn: 'cloud' },
      { py: 'ang', say: '羊', en: 'ah then ng, like ang in sang but more open', ex: '羊', exPy: 'yáng', exEn: 'sheep / goat' },
      { py: 'eng', say: '风', en: 'uh then ng, like eng in length but softer', ex: '风', exPy: 'fēng', exEn: 'wind' },
      { py: 'ing', say: '星', en: 'ee then ng, like ing in sing', ex: '星', exPy: 'xīng', exEn: 'star' },
      { py: 'ong', say: '红', en: 'oo then ng, like ong in song with round lips', ex: '红', exPy: 'hóng', exEn: 'red' }
    ],
    tones: [
      { n: 1, py: 'mā', say: '妈', en: 'high and flat, like singing one note', exEn: 'mum' },
      { n: 2, py: 'má', say: '麻', en: 'rising, like asking a question: really?', exEn: 'hemp / numb' },
      { n: 3, py: 'mǎ', say: '马', en: 'down then up, like a little dip and lift', exEn: 'horse' },
      { n: 4, py: 'mà', say: '骂', en: 'falling fast, like a firm no!', exEn: 'scold' }
    ],
    blends: [
      { init: 'b', fin: 'a', tone: 1, py: 'bā', say: '八', en: 'eight', emoji: '8️⃣' },
      { init: 'm', fin: 'a', tone: 1, py: 'mā', say: '妈', en: 'mum', emoji: '👩' },
      { init: 'd', fin: 'a', tone: 4, py: 'dà', say: '大', en: 'big', emoji: '🐘' },
      { init: 'h', fin: 'ao', tone: 3, py: 'hǎo', say: '好', en: 'good', emoji: '👍' },
      { init: 'm', fin: 'ao', tone: 1, py: 'māo', say: '猫', en: 'cat', emoji: '🐱' },
      { init: 'g', fin: 'ou', tone: 3, py: 'gǒu', say: '狗', en: 'dog', emoji: '🐶' },
      { init: 'n', fin: 'iu', tone: 2, py: 'niú', say: '牛', en: 'cow / ox', emoji: '🐮' },
      { init: 'y', fin: 'ang', tone: 2, py: 'yáng', say: '羊', en: 'sheep / goat', emoji: '🐑' },
      { init: 'm', fin: 'a', tone: 3, py: 'mǎ', say: '马', en: 'horse', emoji: '🐴' },
      { init: 'y', fin: 'ü', tone: 2, py: 'yú', say: '鱼', en: 'fish', emoji: '🐟' },
      { init: 'sh', fin: 'ui', tone: 3, py: 'shuǐ', say: '水', en: 'water', emoji: '💧' },
      { init: 'sh', fin: 'an', tone: 1, py: 'shān', say: '山', en: 'mountain', emoji: '⛰️' },
      { init: 'r', fin: 'en', tone: 2, py: 'rén', say: '人', en: 'person', emoji: '🧍' },
      { init: 'sh', fin: 'ou', tone: 3, py: 'shǒu', say: '手', en: 'hand', emoji: '✋' },
      { init: 'k', fin: 'ou', tone: 3, py: 'kǒu', say: '口', en: 'mouth', emoji: '👄' },
      { init: 'm', fin: 'u', tone: 4, py: 'mù', say: '木', en: 'wood / tree', emoji: '🪵' },
      { init: 'h', fin: 'ong', tone: 2, py: 'hóng', say: '红', en: 'red', emoji: '🔴' },
      { init: 'l', fin: 'an', tone: 2, py: 'lán', say: '蓝', en: 'blue', emoji: '🔵' },
      { init: 'b', fin: 'ai', tone: 2, py: 'bái', say: '白', en: 'white', emoji: '⚪' },
      { init: 'h', fin: 'ei', tone: 1, py: 'hēi', say: '黑', en: 'black', emoji: '⚫' },
      { init: 'x', fin: 'ing', tone: 1, py: 'xīng', say: '星', en: 'star', emoji: '⭐' },
      { init: 'f', fin: 'eng', tone: 1, py: 'fēng', say: '风', en: 'wind', emoji: '🌬️' },
      { init: 'y', fin: 'ün', tone: 2, py: 'yún', say: '云', en: 'cloud', emoji: '☁️' },
      { init: 'ch', fin: 'un', tone: 1, py: 'chūn', say: '春', en: 'spring', emoji: '🌸' }
    ]
  },

  chars: [
    // Level 1 — picture-like and simple characters
    { c: '日', py: 'rì', en: 'sun', emoji: '☀️', level: 1, word: '日出', wordPy: 'rìchū', wordEn: 'sunrise', hint: 'It looks like the sun with a line in the middle.' },
    { c: '月', py: 'yuè', en: 'moon', emoji: '🌙', level: 1, word: '月亮', wordPy: 'yuèliang', wordEn: 'the moon', hint: 'It is shaped like a crescent moon.' },
    { c: '山', py: 'shān', en: 'mountain', emoji: '⛰️', level: 1, word: '大山', wordPy: 'dàshān', wordEn: 'big mountain', hint: 'Three peaks stand in a row.' },
    { c: '水', py: 'shuǐ', en: 'water', emoji: '💧', level: 1, word: '喝水', wordPy: 'hē shuǐ', wordEn: 'drink water', hint: 'Splashes fly out from a stream in the middle.' },
    { c: '火', py: 'huǒ', en: 'fire', emoji: '🔥', level: 1, word: '大火', wordPy: 'dàhuǒ', wordEn: 'big fire', hint: 'Flames jump up on both sides.' },
    { c: '木', py: 'mù', en: 'wood / tree', emoji: '🌳', level: 1, word: '木头', wordPy: 'mùtou', wordEn: 'wood / log', hint: 'A trunk with branches above and roots below.' },
    { c: '人', py: 'rén', en: 'person', emoji: '🧍', level: 1, word: '大人', wordPy: 'dàrén', wordEn: 'grown-up', hint: 'Two legs walking, like a person standing.' },
    { c: '手', py: 'shǒu', en: 'hand', emoji: '✋', level: 1, word: '小手', wordPy: 'xiǎoshǒu', wordEn: 'little hand', hint: 'Fingers spread out on a hand.' },
    { c: '目', py: 'mù', en: 'eye', emoji: '👁️', level: 1, word: '目光', wordPy: 'mùguāng', wordEn: 'gaze / look', hint: 'An eye turned on its side, with lines inside.' },
    { c: '耳', py: 'ěr', en: 'ear', emoji: '👂', level: 1, word: '耳朵', wordPy: 'ěrduo', wordEn: 'ear', hint: 'It is shaped like the curves of an ear.' },
    { c: '口', py: 'kǒu', en: 'mouth', emoji: '👄', level: 1, word: '口水', wordPy: 'kǒushuǐ', wordEn: 'saliva', hint: 'An open mouth is a square shape.' },
    { c: '大', py: 'dà', en: 'big', emoji: '🐘', level: 1, word: '大象', wordPy: 'dàxiàng', wordEn: 'elephant', hint: 'A person stretching arms and legs wide to look big.' },
    { c: '天', py: 'tiān', en: 'sky / day', emoji: '🌤️', level: 1, word: '今天', wordPy: 'jīntiān', wordEn: 'today', hint: 'A big person with a line above the head: the sky.' },
    { c: '雨', py: 'yǔ', en: 'rain', emoji: '🌧️', level: 1, word: '下雨', wordPy: 'xià yǔ', wordEn: 'to rain', hint: 'Raindrops fall under a cloud line.' },
    { c: '田', py: 'tián', en: 'field', emoji: '🌾', level: 1, word: '田地', wordPy: 'tiándì', wordEn: 'farmland', hint: 'A field divided into four parts by paths.' },
    { c: '鱼', py: 'yú', en: 'fish', emoji: '🐟', level: 1, word: '小鱼', wordPy: 'xiǎoyú', wordEn: 'little fish', hint: 'Head on top, body in the middle, tail below.' },
    { c: '鸟', py: 'niǎo', en: 'bird', emoji: '🐦', level: 1, word: '小鸟', wordPy: 'xiǎoniǎo', wordEn: 'little bird', hint: 'A bird with an eye, wing and tail feathers.' },
    { c: '马', py: 'mǎ', en: 'horse', emoji: '🐴', level: 1, word: '小马', wordPy: 'xiǎomǎ', wordEn: 'pony', hint: 'A mane on top and legs galloping below.' },
    { c: '牛', py: 'niú', en: 'cow / ox', emoji: '🐮', level: 1, word: '牛奶', wordPy: 'niúnǎi', wordEn: 'milk', hint: 'Horns curve up from the head.' },
    { c: '羊', py: 'yáng', en: 'sheep / goat', emoji: '🐑', level: 1, word: '小羊', wordPy: 'xiǎoyáng', wordEn: 'lamb', hint: 'Two horns on top of a woolly body.' },

    // Level 2 — numbers, family and colours
    { c: '一', py: 'yī', en: 'one', emoji: '1️⃣', level: 2, word: '一个', wordPy: 'yí gè', wordEn: 'one (thing)', hint: 'One line means one.' },
    { c: '二', py: 'èr', en: 'two', emoji: '2️⃣', level: 2, word: '二人', wordPy: 'èr rén', wordEn: 'two people', hint: 'Two lines mean two.' },
    { c: '三', py: 'sān', en: 'three', emoji: '3️⃣', level: 2, word: '三只', wordPy: 'sān zhī', wordEn: 'three (animals)', hint: 'Three lines mean three.' },
    { c: '四', py: 'sì', en: 'four', emoji: '4️⃣', level: 2, word: '四季', wordPy: 'sìjì', wordEn: 'four seasons', hint: 'A box with legs inside — count the corners!' },
    { c: '五', py: 'wǔ', en: 'five', emoji: '5️⃣', level: 2, word: '五月', wordPy: 'wǔyuè', wordEn: 'May', hint: 'It looks a bit like a hand with five fingers folded.' },
    { c: '六', py: 'liù', en: 'six', emoji: '6️⃣', level: 2, word: '六月', wordPy: 'liùyuè', wordEn: 'June', hint: 'A little roof with two legs under it.' },
    { c: '七', py: 'qī', en: 'seven', emoji: '7️⃣', level: 2, word: '七天', wordPy: 'qī tiān', wordEn: 'seven days', hint: 'It is like a bent number seven.' },
    { c: '八', py: 'bā', en: 'eight', emoji: '8️⃣', level: 2, word: '八月', wordPy: 'bāyuè', wordEn: 'August', hint: 'Two strokes open out like a smile.' },
    { c: '九', py: 'jiǔ', en: 'nine', emoji: '9️⃣', level: 2, word: '九月', wordPy: 'jiǔyuè', wordEn: 'September', hint: 'A hook that curls like a number nine.' },
    { c: '十', py: 'shí', en: 'ten', emoji: '🔟', level: 2, word: '十月', wordPy: 'shíyuè', wordEn: 'October', hint: 'A cross: one line standing, one line lying.' },
    { c: '爸', py: 'bà', en: 'dad', emoji: '👨', level: 2, word: '爸爸', wordPy: 'bàba', wordEn: 'dad', hint: 'Father on top, and ba below tells you the sound.' },
    { c: '妈', py: 'mā', en: 'mum', emoji: '👩', level: 2, word: '妈妈', wordPy: 'māma', wordEn: 'mum', hint: 'Woman on the left, and ma on the right tells you the sound.' },
    { c: '哥', py: 'gē', en: 'older brother', emoji: '👦', level: 2, word: '哥哥', wordPy: 'gēge', wordEn: 'older brother', hint: 'Two mouths stacked up, calling out.' },
    { c: '姐', py: 'jiě', en: 'older sister', emoji: '👧', level: 2, word: '姐姐', wordPy: 'jiějie', wordEn: 'older sister', hint: 'Woman on the left, and qie on the right hints at the sound.' },
    { c: '弟', py: 'dì', en: 'younger brother', emoji: '🧒', level: 2, word: '弟弟', wordPy: 'dìdi', wordEn: 'younger brother', hint: 'It looks like a bow with a string tied around it.' },
    { c: '妹', py: 'mèi', en: 'younger sister', emoji: '👶', level: 2, word: '妹妹', wordPy: 'mèimei', wordEn: 'younger sister', hint: 'Woman on the left, and wei on the right hints at the sound.' },
    { c: '红', py: 'hóng', en: 'red', emoji: '🔴', level: 2, word: '红色', wordPy: 'hóngsè', wordEn: 'red (colour)', hint: 'Silk thread on the left, dyed red.' },
    { c: '蓝', py: 'lán', en: 'blue', emoji: '🔵', level: 2, word: '蓝色', wordPy: 'lánsè', wordEn: 'blue (colour)', hint: 'Grass on top — blue dye comes from plants.' },
    { c: '绿', py: 'lǜ', en: 'green', emoji: '🟢', level: 2, word: '绿色', wordPy: 'lǜsè', wordEn: 'green (colour)', hint: 'Silk thread on the left, dyed green.' },
    { c: '白', py: 'bái', en: 'white', emoji: '⚪', level: 2, word: '白色', wordPy: 'báisè', wordEn: 'white (colour)', hint: 'Sunlight shining bright and white.' },

    // Level 3 — school, nature and food
    { c: '书', py: 'shū', en: 'book', emoji: '📖', level: 3, word: '看书', wordPy: 'kàn shū', wordEn: 'read a book', hint: 'Lines of writing with a pen stroke through them.' },
    { c: '学', py: 'xué', en: 'learn / study', emoji: '🎒', level: 3, word: '学习', wordPy: 'xuéxí', wordEn: 'study / learn', hint: 'Hands above a child under a roof: learning at school.' },
    { c: '校', py: 'xiào', en: 'school', emoji: '🏫', level: 3, word: '学校', wordPy: 'xuéxiào', wordEn: 'school', hint: 'Wood on the left — schools were built of wood.' },
    { c: '老', py: 'lǎo', en: 'old', emoji: '👴', level: 3, word: '老师', wordPy: 'lǎoshī', wordEn: 'teacher', hint: 'An old person with a walking stick and long hair.' },
    { c: '师', py: 'shī', en: 'teacher / master', emoji: '🧑‍🏫', level: 3, word: '老师', wordPy: 'lǎoshī', wordEn: 'teacher', hint: 'It stands tall and straight, like a teacher at the board.' },
    { c: '朋', py: 'péng', en: 'friend', emoji: '🤝', level: 3, word: '朋友', wordPy: 'péngyou', wordEn: 'friend', hint: 'Two moons side by side, like two friends together.' },
    { c: '友', py: 'yǒu', en: 'friend', emoji: '💛', level: 3, word: '朋友', wordPy: 'péngyou', wordEn: 'friend', hint: 'Two hands reaching out to help each other.' },
    { c: '花', py: 'huā', en: 'flower', emoji: '🌸', level: 3, word: '小花', wordPy: 'xiǎohuā', wordEn: 'little flower', hint: 'Grass on top, and hua below tells you the sound.' },
    { c: '树', py: 'shù', en: 'tree', emoji: '🌲', level: 3, word: '大树', wordPy: 'dàshù', wordEn: 'big tree', hint: 'Wood on the left, with branches reaching out.' },
    { c: '猫', py: 'māo', en: 'cat', emoji: '🐱', level: 3, word: '小猫', wordPy: 'xiǎomāo', wordEn: 'kitten / little cat', hint: 'An animal on the left, and miao on the right is its sound.' },
    { c: '狗', py: 'gǒu', en: 'dog', emoji: '🐶', level: 3, word: '小狗', wordPy: 'xiǎogǒu', wordEn: 'puppy / little dog', hint: 'An animal on the left, and gou on the right hints at the sound.' },
    { c: '饭', py: 'fàn', en: 'rice / meal', emoji: '🍚', level: 3, word: '吃饭', wordPy: 'chī fàn', wordEn: 'eat a meal', hint: 'Food on the left, ready to eat.' },
    { c: '茶', py: 'chá', en: 'tea', emoji: '🍵', level: 3, word: '喝茶', wordPy: 'hē chá', wordEn: 'drink tea', hint: 'Grass on top and wood below: tea leaves on a bush.' },
    { c: '果', py: 'guǒ', en: 'fruit', emoji: '🍎', level: 3, word: '水果', wordPy: 'shuǐguǒ', wordEn: 'fruit', hint: 'A round fruit hanging on a tree.' },
    { c: '春', py: 'chūn', en: 'spring', emoji: '🌷', level: 3, word: '春天', wordPy: 'chūntiān', wordEn: 'springtime', hint: 'Sun below, and new plants sprouting above it.' },
    { c: '夏', py: 'xià', en: 'summer', emoji: '☀️', level: 3, word: '夏天', wordPy: 'xiàtiān', wordEn: 'summertime', hint: 'A person with a big head, hot in the summer sun.' },
    { c: '秋', py: 'qiū', en: 'autumn', emoji: '🍂', level: 3, word: '秋天', wordPy: 'qiūtiān', wordEn: 'autumn / fall', hint: 'Grain on the left and fire on the right: harvest time.' },
    { c: '冬', py: 'dōng', en: 'winter', emoji: '❄️', level: 3, word: '冬天', wordPy: 'dōngtiān', wordEn: 'wintertime', hint: 'Two dots below are drops of ice.' },
    { c: '风', py: 'fēng', en: 'wind', emoji: '🌬️', level: 3, word: '大风', wordPy: 'dàfēng', wordEn: 'strong wind', hint: 'Wind swirling inside a frame.' },
    { c: '云', py: 'yún', en: 'cloud', emoji: '☁️', level: 3, word: '白云', wordPy: 'báiyún', wordEn: 'white cloud', hint: 'A flat cloud floating with a curl below.' }
  ],

  scenes: [
    {
      id: 'greetings', titleEn: 'Say Hello', titleZh: '打招呼', emoji: '👋',
      lines: [
        { zh: '你好！', py: 'Nǐ hǎo!', en: 'Hello!' },
        { zh: '早上好！', py: 'Zǎoshang hǎo!', en: 'Good morning!' },
        { zh: '我叫小熊猫。', py: 'Wǒ jiào Xiǎo Xióngmāo.', en: 'My name is Little Panda.' },
        { zh: '你叫什么名字？', py: 'Nǐ jiào shénme míngzi?', en: 'What is your name?' },
        { zh: '谢谢你！', py: 'Xièxie nǐ!', en: 'Thank you!' },
        { zh: '再见！', py: 'Zàijiàn!', en: 'Goodbye!' }
      ]
    },
    {
      id: 'family', titleEn: 'My Family', titleZh: '我的家', emoji: '🏠',
      lines: [
        { zh: '这是我爸爸。', py: 'Zhè shì wǒ bàba.', en: 'This is my dad.' },
        { zh: '这是我妈妈。', py: 'Zhè shì wǒ māma.', en: 'This is my mum.' },
        { zh: '我有哥哥。', py: 'Wǒ yǒu gēge.', en: 'I have an older brother.' },
        { zh: '我有妹妹。', py: 'Wǒ yǒu mèimei.', en: 'I have a younger sister.' },
        { zh: '我爱我的家。', py: 'Wǒ ài wǒ de jiā.', en: 'I love my family.' },
        { zh: '我们一起玩。', py: 'Wǒmen yìqǐ wán.', en: 'We play together.' }
      ]
    },
    {
      id: 'food', titleEn: 'Yummy Food', titleZh: '好吃的', emoji: '🍚',
      lines: [
        { zh: '我饿了。', py: 'Wǒ è le.', en: 'I am hungry.' },
        { zh: '我想吃饭。', py: 'Wǒ xiǎng chī fàn.', en: 'I want to eat rice / a meal.' },
        { zh: '我喜欢吃苹果。', py: 'Wǒ xǐhuan chī píngguǒ.', en: 'I like eating apples.' },
        { zh: '我想喝水。', py: 'Wǒ xiǎng hē shuǐ.', en: 'I want to drink water.' },
        { zh: '牛奶好喝。', py: 'Niúnǎi hǎohē.', en: 'Milk tastes good.' },
        { zh: '我吃饱了。', py: 'Wǒ chī bǎo le.', en: 'I am full.' }
      ]
    },
    {
      id: 'school', titleEn: 'At School', titleZh: '在学校', emoji: '🏫',
      lines: [
        { zh: '我去学校。', py: 'Wǒ qù xuéxiào.', en: 'I go to school.' },
        { zh: '老师好！', py: 'Lǎoshī hǎo!', en: 'Hello, teacher!' },
        { zh: '我看书。', py: 'Wǒ kàn shū.', en: 'I read a book.' },
        { zh: '我写字。', py: 'Wǒ xiě zì.', en: 'I write characters.' },
        { zh: '这是我的朋友。', py: 'Zhè shì wǒ de péngyou.', en: 'This is my friend.' },
        { zh: '我们一起学习。', py: 'Wǒmen yìqǐ xuéxí.', en: 'We study together.' }
      ]
    },
    {
      id: 'animals', titleEn: 'Animals', titleZh: '动物', emoji: '🐼',
      lines: [
        { zh: '小猫在哪里？', py: 'Xiǎomāo zài nǎlǐ?', en: 'Where is the little cat?' },
        { zh: '小狗跑得快。', py: 'Xiǎogǒu pǎo de kuài.', en: 'The puppy runs fast.' },
        { zh: '小鸟会飞。', py: 'Xiǎoniǎo huì fēi.', en: 'The little bird can fly.' },
        { zh: '小鱼在水里。', py: 'Xiǎoyú zài shuǐ lǐ.', en: 'The little fish is in the water.' },
        { zh: '小马吃草。', py: 'Xiǎomǎ chī cǎo.', en: 'The pony eats grass.' },
        { zh: '我喜欢熊猫。', py: 'Wǒ xǐhuan xióngmāo.', en: 'I like pandas.' }
      ]
    },
    {
      id: 'colours-numbers', titleEn: 'Colours and Numbers', titleZh: '颜色和数字', emoji: '🌈',
      lines: [
        { zh: '这是什么颜色？', py: 'Zhè shì shénme yánsè?', en: 'What colour is this?' },
        { zh: '这是红色。', py: 'Zhè shì hóngsè.', en: 'This is red.' },
        { zh: '天空是蓝色的。', py: 'Tiānkōng shì lánsè de.', en: 'The sky is blue.' },
        { zh: '草是绿色的。', py: 'Cǎo shì lǜsè de.', en: 'The grass is green.' },
        { zh: '一、二、三、四、五。', py: 'Yī, èr, sān, sì, wǔ.', en: 'One, two, three, four, five.' },
        { zh: '我有十个苹果。', py: 'Wǒ yǒu shí gè píngguǒ.', en: 'I have ten apples.' }
      ]
    }
  ],

  books: [
    {
      id: 'panda-wakes-up', titleEn: 'Little Panda Wakes Up', titleZh: '小熊猫起床了', emoji: '🌅',
      pages: [
        { zh: '小熊猫起床了。', py: 'Xiǎo xióngmāo qǐchuáng le.', en: 'Little Panda wakes up.', emoji: '🐼' },
        { zh: '太阳出来了。', py: 'Tàiyáng chūlái le.', en: 'The sun comes out.', emoji: '☀️' },
        { zh: '小熊猫洗手。', py: 'Xiǎo xióngmāo xǐ shǒu.', en: 'Little Panda washes his hands.', emoji: '🧼' },
        { zh: '小熊猫吃饭。', py: 'Xiǎo xióngmāo chī fàn.', en: 'Little Panda eats breakfast.', emoji: '🍚' },
        { zh: '小熊猫去学校。', py: 'Xiǎo xióngmāo qù xuéxiào.', en: 'Little Panda goes to school.', emoji: '🎒' },
        { zh: '小熊猫说：你好！', py: 'Xiǎo xióngmāo shuō: Nǐ hǎo!', en: 'Little Panda says: Hello!', emoji: '👋' }
      ]
    },
    {
      id: 'panda-and-cat', titleEn: 'Little Panda and the Cat', titleZh: '小熊猫和小猫', emoji: '🐱',
      pages: [
        { zh: '小熊猫看见小猫。', py: 'Xiǎo xióngmāo kànjiàn xiǎomāo.', en: 'Little Panda sees a little cat.', emoji: '🐼' },
        { zh: '小猫说：你好！', py: 'Xiǎomāo shuō: Nǐ hǎo!', en: 'The little cat says: Hello!', emoji: '🐱' },
        { zh: '小熊猫和小猫一起跑。', py: 'Xiǎo xióngmāo hé xiǎomāo yìqǐ pǎo.', en: 'Little Panda and the cat run together.', emoji: '🏃' },
        { zh: '小猫喝牛奶。', py: 'Xiǎomāo hē niúnǎi.', en: 'The little cat drinks milk.', emoji: '🥛' },
        { zh: '小熊猫吃苹果。', py: 'Xiǎo xióngmāo chī píngguǒ.', en: 'Little Panda eats an apple.', emoji: '🍎' },
        { zh: '他们是好朋友。', py: 'Tāmen shì hǎo péngyou.', en: 'They are good friends.', emoji: '💛' }
      ]
    },
    {
      id: 'panda-rainy-day', titleEn: 'A Rainy Day', titleZh: '下雨了', emoji: '🌧️',
      pages: [
        { zh: '今天下雨了。', py: 'Jīntiān xià yǔ le.', en: 'It is raining today.', emoji: '🌧️' },
        { zh: '小熊猫看雨。', py: 'Xiǎo xióngmāo kàn yǔ.', en: 'Little Panda watches the rain.', emoji: '🐼' },
        { zh: '小鱼在水里游。', py: 'Xiǎoyú zài shuǐ lǐ yóu.', en: 'The little fish swims in the water.', emoji: '🐟' },
        { zh: '小鸟在树上。', py: 'Xiǎoniǎo zài shù shang.', en: 'The little bird is in the tree.', emoji: '🐦' },
        { zh: '雨停了。', py: 'Yǔ tíng le.', en: 'The rain stops.', emoji: '🌤️' },
        { zh: '看，彩虹！', py: 'Kàn, cǎihóng!', en: 'Look, a rainbow!', emoji: '🌈' }
      ]
    },
    {
      id: 'panda-counts', titleEn: 'Little Panda Counts', titleZh: '小熊猫数一数', emoji: '🔢',
      pages: [
        { zh: '一个苹果。', py: 'Yí gè píngguǒ.', en: 'One apple.', emoji: '🍎' },
        { zh: '两只小鸟。', py: 'Liǎng zhī xiǎoniǎo.', en: 'Two little birds.', emoji: '🐦' },
        { zh: '三朵小花。', py: 'Sān duǒ xiǎohuā.', en: 'Three little flowers.', emoji: '🌸' },
        { zh: '四条小鱼。', py: 'Sì tiáo xiǎoyú.', en: 'Four little fish.', emoji: '🐟' },
        { zh: '五颗星星。', py: 'Wǔ kē xīngxing.', en: 'Five stars.', emoji: '⭐' },
        { zh: '小熊猫笑了。', py: 'Xiǎo xióngmāo xiào le.', en: 'Little Panda smiles.', emoji: '😊' }
      ]
    }
  ],

  songs: [
    {
      id: 'hello-song', titleEn: 'Hello, Hello', titleZh: '你好歌', emoji: '👋',
      lines: [
        { zh: '你好，你好，早上好。', py: 'Nǐ hǎo, nǐ hǎo, zǎoshang hǎo.', en: 'Hello, hello, good morning.' },
        { zh: '太阳出来对我笑。', py: 'Tàiyáng chūlái duì wǒ xiào.', en: 'The sun comes out and smiles at me.' },
        { zh: '我和朋友手拉手。', py: 'Wǒ hé péngyou shǒu lā shǒu.', en: 'My friend and I hold hands.' },
        { zh: '一起唱歌一起跳。', py: 'Yìqǐ chànggē yìqǐ tiào.', en: 'We sing together and jump together.' }
      ]
    },
    {
      id: 'counting-song', titleEn: 'Count With Me', titleZh: '数一数', emoji: '🔢',
      lines: [
        { zh: '一二三，拍拍手。', py: 'Yī èr sān, pāi pāi shǒu.', en: 'One two three, clap your hands.' },
        { zh: '四五六，点点头。', py: 'Sì wǔ liù, diǎn diǎn tóu.', en: 'Four five six, nod your head.' },
        { zh: '七八九，转个圈。', py: 'Qī bā jiǔ, zhuàn gè quān.', en: 'Seven eight nine, turn around.' },
        { zh: '数到十，笑一笑。', py: 'Shǔ dào shí, xiào yi xiào.', en: 'Count to ten, and give a smile.' }
      ]
    },
    {
      id: 'colours-song', titleEn: 'Colours All Around', titleZh: '颜色歌', emoji: '🌈',
      lines: [
        { zh: '红苹果，红又红。', py: 'Hóng píngguǒ, hóng yòu hóng.', en: 'Red apple, red, red, red.' },
        { zh: '蓝天空，蓝又蓝。', py: 'Lán tiānkōng, lán yòu lán.', en: 'Blue sky, blue, blue, blue.' },
        { zh: '绿草地，绿又绿。', py: 'Lǜ cǎodì, lǜ yòu lǜ.', en: 'Green grass, green, green, green.' },
        { zh: '白云飘，白又白。', py: 'Báiyún piāo, bái yòu bái.', en: 'White clouds float, white, white, white.' }
      ]
    },
    {
      id: 'animals-song', titleEn: 'Animals Play', titleZh: '小动物', emoji: '🐾',
      lines: [
        { zh: '小猫小猫，喵喵喵。', py: 'Xiǎomāo xiǎomāo, miāo miāo miāo.', en: 'Little cat, little cat, meow meow meow.' },
        { zh: '小狗小狗，汪汪汪。', py: 'Xiǎogǒu xiǎogǒu, wāng wāng wāng.', en: 'Little dog, little dog, woof woof woof.' },
        { zh: '小鸟小鸟，飞飞飞。', py: 'Xiǎoniǎo xiǎoniǎo, fēi fēi fēi.', en: 'Little bird, little bird, fly fly fly.' },
        { zh: '小鱼小鱼，游游游。', py: 'Xiǎoyú xiǎoyú, yóu yóu yóu.', en: 'Little fish, little fish, swim swim swim.' }
      ]
    }
  ]
};
