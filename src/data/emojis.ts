export type EmojiCategory =
  | 'Smileys'
  | 'People'
  | 'Animals'
  | 'Food'
  | 'Activities'
  | 'Travel'
  | 'Objects'
  | 'Symbols';

export interface EmojiEntry {
  emoji: string;
  code: string;
  name: string;
  aliases?: string[];
  category: EmojiCategory;
}

export const EMOJI_CATEGORIES: EmojiCategory[] = [
  'Smileys',
  'People',
  'Animals',
  'Food',
  'Activities',
  'Travel',
  'Objects',
  'Symbols',
];

export const EMOJI_CATALOG: EmojiEntry[] = [
  // Smileys
  { emoji: '😀', code: '1f600', name: 'grinning', aliases: ['happy'], category: 'Smileys' },
  { emoji: '😃', code: '1f603', name: 'smiley', category: 'Smileys' },
  { emoji: '😄', code: '1f604', name: 'smile', aliases: ['happy'], category: 'Smileys' },
  { emoji: '😁', code: '1f601', name: 'grin', category: 'Smileys' },
  { emoji: '😆', code: '1f606', name: 'laughing', aliases: ['xd', 'satisfied'], category: 'Smileys' },
  { emoji: '😅', code: '1f605', name: 'sweat_smile', category: 'Smileys' },
  { emoji: '🤣', code: '1f923', name: 'rofl', aliases: ['rolling_on_the_floor_laughing'], category: 'Smileys' },
  { emoji: '😂', code: '1f602', name: 'joy', aliases: ['tears', 'lol'], category: 'Smileys' },
  { emoji: '🙂', code: '1f642', name: 'slightly_smiling_face', aliases: ['slight_smile'], category: 'Smileys' },
  { emoji: '🙃', code: '1f643', name: 'upside_down_face', category: 'Smileys' },
  { emoji: '😉', code: '1f609', name: 'wink', category: 'Smileys' },
  { emoji: '😊', code: '1f60a', name: 'blush', aliases: ['uwu'], category: 'Smileys' },
  { emoji: '😇', code: '1f607', name: 'innocent', aliases: ['angel'], category: 'Smileys' },
  { emoji: '🥰', code: '1f970', name: 'smiling_face_with_three_hearts', aliases: ['in_love', 'love_face'], category: 'Smileys' },
  { emoji: '😍', code: '1f60d', name: 'heart_eyes', aliases: ['love'], category: 'Smileys' },
  { emoji: '🤩', code: '1f929', name: 'star_struck', aliases: ['star_eyes'], category: 'Smileys' },
  { emoji: '😘', code: '1f618', name: 'kissing_heart', aliases: ['kiss'], category: 'Smileys' },
  { emoji: '😗', code: '1f617', name: 'kissing', category: 'Smileys' },
  { emoji: '😋', code: '1f60b', name: 'yum', category: 'Smileys' },
  { emoji: '😛', code: '1f61b', name: 'stuck_out_tongue', aliases: ['tongue'], category: 'Smileys' },
  { emoji: '😜', code: '1f61c', name: 'stuck_out_tongue_winking_eye', aliases: ['zany'], category: 'Smileys' },
  { emoji: '🤪', code: '1f92a', name: 'zany_face', aliases: ['crazy'], category: 'Smileys' },
  { emoji: '😝', code: '1f61d', name: 'stuck_out_tongue_closed_eyes', category: 'Smileys' },
  { emoji: '🤑', code: '1f911', name: 'money_mouth_face', aliases: ['rich'], category: 'Smileys' },
  { emoji: '🤗', code: '1f917', name: 'hugs', aliases: ['hugging'], category: 'Smileys' },
  { emoji: '🤭', code: '1f92d', name: 'hand_over_mouth', aliases: ['giggle'], category: 'Smileys' },
  { emoji: '🤫', code: '1f92b', name: 'shushing_face', aliases: ['shh', 'quiet'], category: 'Smileys' },
  { emoji: '🤔', code: '1f914', name: 'thinking', aliases: ['hmm'], category: 'Smileys' },
  { emoji: '🤐', code: '1f910', name: 'zipper_mouth_face', aliases: ['sealed'], category: 'Smileys' },
  { emoji: '🤨', code: '1f928', name: 'raised_eyebrow', aliases: ['sus'], category: 'Smileys' },
  { emoji: '😐', code: '1f610', name: 'neutral_face', category: 'Smileys' },
  { emoji: '😑', code: '1f611', name: 'expressionless', category: 'Smileys' },
  { emoji: '😶', code: '1f636', name: 'no_mouth', category: 'Smileys' },
  { emoji: '😏', code: '1f60f', name: 'smirk', category: 'Smileys' },
  { emoji: '😒', code: '1f612', name: 'unamused', category: 'Smileys' },
  { emoji: '🙄', code: '1f644', name: 'roll_eyes', aliases: ['eyeroll'], category: 'Smileys' },
  { emoji: '😬', code: '1f62c', name: 'grimacing', aliases: ['awkward'], category: 'Smileys' },
  { emoji: '😌', code: '1f60c', name: 'relieved', category: 'Smileys' },
  { emoji: '😔', code: '1f614', name: 'pensive', aliases: ['sad'], category: 'Smileys' },
  { emoji: '😪', code: '1f62a', name: 'sleepy', category: 'Smileys' },
  { emoji: '😴', code: '1f634', name: 'sleeping', aliases: ['zzz'], category: 'Smileys' },
  { emoji: '😷', code: '1f637', name: 'mask', category: 'Smileys' },
  { emoji: '🤒', code: '1f912', name: 'thermometer_face', aliases: ['sick'], category: 'Smileys' },
  { emoji: '🤕', code: '1f915', name: 'head_bandage', category: 'Smileys' },
  { emoji: '🤢', code: '1f922', name: 'nauseated_face', category: 'Smileys' },
  { emoji: '🤮', code: '1f92e', name: 'vomiting_face', category: 'Smileys' },
  { emoji: '🤧', code: '1f927', name: 'sneezing_face', category: 'Smileys' },
  { emoji: '🥵', code: '1f975', name: 'hot_face', category: 'Smileys' },
  { emoji: '🥶', code: '1f976', name: 'cold_face', category: 'Smileys' },
  { emoji: '🥴', code: '1f974', name: 'woozy_face', category: 'Smileys' },
  { emoji: '😵', code: '1f635', name: 'dizzy_face', category: 'Smileys' },
  { emoji: '🤯', code: '1f92f', name: 'exploding_head', aliases: ['mind_blown'], category: 'Smileys' },
  { emoji: '🤠', code: '1f920', name: 'cowboy_hat_face', aliases: ['cowboy'], category: 'Smileys' },
  { emoji: '🥳', code: '1f973', name: 'partying_face', aliases: ['party'], category: 'Smileys' },
  { emoji: '😎', code: '1f60e', name: 'sunglasses', aliases: ['cool'], category: 'Smileys' },
  { emoji: '🤓', code: '1f913', name: 'nerd_face', aliases: ['nerd'], category: 'Smileys' },
  { emoji: '🧐', code: '1f9d0', name: 'monocle_face', category: 'Smileys' },
  { emoji: '😕', code: '1f615', name: 'confused', category: 'Smileys' },
  { emoji: '😟', code: '1f61f', name: 'worried', category: 'Smileys' },
  { emoji: '😮', code: '1f62e', name: 'open_mouth', aliases: ['wow'], category: 'Smileys' },
  { emoji: '😯', code: '1f62f', name: 'hushed', category: 'Smileys' },
  { emoji: '😲', code: '1f632', name: 'astonished', category: 'Smileys' },
  { emoji: '😳', code: '1f633', name: 'flushed', aliases: ['blushing'], category: 'Smileys' },
  { emoji: '🥺', code: '1f97a', name: 'pleading_face', aliases: ['puppy_eyes', 'please'], category: 'Smileys' },
  { emoji: '😢', code: '1f622', name: 'cry', aliases: ['tear'], category: 'Smileys' },
  { emoji: '😭', code: '1f62d', name: 'sob', aliases: ['crying'], category: 'Smileys' },
  { emoji: '😱', code: '1f631', name: 'scream', aliases: ['omg'], category: 'Smileys' },
  { emoji: '😤', code: '1f624', name: 'triumph', aliases: ['huff'], category: 'Smileys' },
  { emoji: '😡', code: '1f621', name: 'rage', aliases: ['angry', 'mad'], category: 'Smileys' },
  { emoji: '😠', code: '1f620', name: 'angry', category: 'Smileys' },
  { emoji: '🤬', code: '1f92c', name: 'cursing_face', aliases: ['swearing'], category: 'Smileys' },
  { emoji: '😈', code: '1f608', name: 'smiling_imp', aliases: ['devil'], category: 'Smileys' },
  { emoji: '👿', code: '1f47f', name: 'imp', category: 'Smileys' },
  { emoji: '💀', code: '1f480', name: 'skull', aliases: ['dead', 'rip'], category: 'Smileys' },
  { emoji: '🤡', code: '1f921', name: 'clown_face', aliases: ['clown'], category: 'Smileys' },
  { emoji: '👻', code: '1f47b', name: 'ghost', aliases: ['boo'], category: 'Smileys' },
  { emoji: '👽', code: '1f47d', name: 'alien', category: 'Smileys' },
  { emoji: '🤖', code: '1f916', name: 'robot', aliases: ['bot'], category: 'Smileys' },
  { emoji: '💩', code: '1f4a9', name: 'poop', aliases: ['hankey'], category: 'Smileys' },

  // People & Gestures
  { emoji: '👋', code: '1f44b', name: 'wave', aliases: ['hi', 'hello', 'bye'], category: 'People' },
  { emoji: '🤚', code: '1f91a', name: 'raised_back_of_hand', category: 'People' },
  { emoji: '✋', code: '270b', name: 'raised_hand', aliases: ['high_five', 'stop'], category: 'People' },
  { emoji: '👌', code: '1f44c', name: 'ok_hand', aliases: ['ok'], category: 'People' },
  { emoji: '🤌', code: '1f90c', name: 'pinched_fingers', aliases: ['chefs_kiss'], category: 'People' },
  { emoji: '✌️', code: '270c', name: 'v', aliases: ['peace'], category: 'People' },
  { emoji: '🤞', code: '1f91e', name: 'crossed_fingers', aliases: ['luck'], category: 'People' },
  { emoji: '🤟', code: '1f91f', name: 'love_you_gesture', category: 'People' },
  { emoji: '🤘', code: '1f918', name: 'metal', aliases: ['rock_on'], category: 'People' },
  { emoji: '🤙', code: '1f919', name: 'call_me_hand', aliases: ['shaka'], category: 'People' },
  { emoji: '👍', code: '1f44d', name: 'thumbsup', aliases: ['+1', 'like', 'yes'], category: 'People' },
  { emoji: '👎', code: '1f44e', name: 'thumbsdown', aliases: ['-1', 'dislike', 'no'], category: 'People' },
  { emoji: '✊', code: '270a', name: 'fist', category: 'People' },
  { emoji: '👊', code: '1f44a', name: 'punch', aliases: ['fist_bump'], category: 'People' },
  { emoji: '👏', code: '1f44f', name: 'clap', aliases: ['applause'], category: 'People' },
  { emoji: '🙌', code: '1f64c', name: 'raised_hands', aliases: ['hooray'], category: 'People' },
  { emoji: '🫶', code: '1faf6', name: 'heart_hands', category: 'People' },
  { emoji: '🤝', code: '1f91d', name: 'handshake', aliases: ['deal'], category: 'People' },
  { emoji: '🙏', code: '1f64f', name: 'pray', aliases: ['please', 'thanks', 'namaste'], category: 'People' },
  { emoji: '💪', code: '1f4aa', name: 'muscle', aliases: ['strong', 'flex'], category: 'People' },
  { emoji: '👀', code: '1f440', name: 'eyes', aliases: ['look', 'watching'], category: 'People' },
  { emoji: '🧠', code: '1f9e0', name: 'brain', aliases: ['smart'], category: 'People' },

  // Animals & Nature
  { emoji: '🐶', code: '1f436', name: 'dog', aliases: ['puppy'], category: 'Animals' },
  { emoji: '🐱', code: '1f431', name: 'cat', aliases: ['kitty'], category: 'Animals' },
  { emoji: '🐭', code: '1f42d', name: 'mouse', category: 'Animals' },
  { emoji: '🐰', code: '1f430', name: 'rabbit', aliases: ['bunny'], category: 'Animals' },
  { emoji: '🦊', code: '1f98a', name: 'fox_face', aliases: ['fox'], category: 'Animals' },
  { emoji: '🐻', code: '1f43b', name: 'bear', category: 'Animals' },
  { emoji: '🐼', code: '1f43c', name: 'panda_face', aliases: ['panda'], category: 'Animals' },
  { emoji: '🦁', code: '1f981', name: 'lion', category: 'Animals' },
  { emoji: '🐸', code: '1f438', name: 'frog', category: 'Animals' },
  { emoji: '🐵', code: '1f435', name: 'monkey_face', aliases: ['monkey'], category: 'Animals' },
  { emoji: '🙈', code: '1f648', name: 'see_no_evil', category: 'Animals' },
  { emoji: '🙉', code: '1f649', name: 'hear_no_evil', category: 'Animals' },
  { emoji: '🙊', code: '1f64a', name: 'speak_no_evil', category: 'Animals' },
  { emoji: '🦄', code: '1f984', name: 'unicorn', category: 'Animals' },
  { emoji: '🐝', code: '1f41d', name: 'bee', category: 'Animals' },
  { emoji: '🦋', code: '1f98b', name: 'butterfly', category: 'Animals' },
  { emoji: '🌸', code: '1f338', name: 'cherry_blossom', aliases: ['flower'], category: 'Animals' },
  { emoji: '🌹', code: '1f339', name: 'rose', category: 'Animals' },
  { emoji: '🌻', code: '1f33b', name: 'sunflower', category: 'Animals' },
  { emoji: '🌿', code: '1f33f', name: 'herb', aliases: ['leaf'], category: 'Animals' },
  { emoji: '🌈', code: '1f308', name: 'rainbow', category: 'Animals' },
  { emoji: '⭐', code: '2b50', name: 'star', category: 'Animals' },
  { emoji: '✨', code: '2728', name: 'sparkles', aliases: ['magic'], category: 'Animals' },
  { emoji: '🔥', code: '1f525', name: 'fire', aliases: ['lit', 'hot'], category: 'Animals' },
  { emoji: '💧', code: '1f4a7', name: 'droplet', aliases: ['water'], category: 'Animals' },
  { emoji: '⚡', code: '26a1', name: 'zap', aliases: ['lightning'], category: 'Animals' },
  { emoji: '☀️', code: '2600', name: 'sunny', aliases: ['sun'], category: 'Animals' },
  { emoji: '🌙', code: '1f319', name: 'crescent_moon', aliases: ['moon'], category: 'Animals' },

  // Food & Drink
  { emoji: '🍎', code: '1f34e', name: 'apple', category: 'Food' },
  { emoji: '🍓', code: '1f353', name: 'strawberry', category: 'Food' },
  { emoji: '🍑', code: '1f351', name: 'peach', category: 'Food' },
  { emoji: '🍉', code: '1f349', name: 'watermelon', category: 'Food' },
  { emoji: '🍕', code: '1f355', name: 'pizza', category: 'Food' },
  { emoji: '🍔', code: '1f354', name: 'hamburger', aliases: ['burger'], category: 'Food' },
  { emoji: '🍟', code: '1f35f', name: 'fries', category: 'Food' },
  { emoji: '🌮', code: '1f32e', name: 'taco', category: 'Food' },
  { emoji: '🍣', code: '1f363', name: 'sushi', category: 'Food' },
  { emoji: '🍩', code: '1f369', name: 'doughnut', aliases: ['donut'], category: 'Food' },
  { emoji: '🍪', code: '1f36a', name: 'cookie', category: 'Food' },
  { emoji: '🎂', code: '1f382', name: 'birthday', aliases: ['cake'], category: 'Food' },
  { emoji: '🍫', code: '1f36b', name: 'chocolate_bar', aliases: ['chocolate'], category: 'Food' },
  { emoji: '☕', code: '2615', name: 'coffee', category: 'Food' },
  { emoji: '🍵', code: '1f375', name: 'tea', category: 'Food' },
  { emoji: '🧋', code: '1f9cb', name: 'bubble_tea', aliases: ['boba'], category: 'Food' },
  { emoji: '🍺', code: '1f37a', name: 'beer', category: 'Food' },
  { emoji: '🥂', code: '1f942', name: 'clinking_glasses', aliases: ['cheers'], category: 'Food' },
  { emoji: '🍷', code: '1f377', name: 'wine_glass', aliases: ['wine'], category: 'Food' },

  // Activities
  { emoji: '🎉', code: '1f389', name: 'tada', aliases: ['party', 'congrats'], category: 'Activities' },
  { emoji: '🎊', code: '1f38a', name: 'confetti_ball', category: 'Activities' },
  { emoji: '🎁', code: '1f381', name: 'gift', aliases: ['present'], category: 'Activities' },
  { emoji: '🏆', code: '1f3c6', name: 'trophy', aliases: ['win', 'winner'], category: 'Activities' },
  { emoji: '🥇', code: '1f947', name: 'first_place_medal', aliases: ['gold'], category: 'Activities' },
  { emoji: '⚽', code: '26bd', name: 'soccer', aliases: ['football'], category: 'Activities' },
  { emoji: '🏀', code: '1f3c0', name: 'basketball', category: 'Activities' },
  { emoji: '🎮', code: '1f3ae', name: 'video_game', aliases: ['gaming', 'game'], category: 'Activities' },
  { emoji: '🎧', code: '1f3a7', name: 'headphones', aliases: ['music'], category: 'Activities' },
  { emoji: '🎵', code: '1f3b5', name: 'musical_note', category: 'Activities' },
  { emoji: '🎬', code: '1f3ac', name: 'clapper', aliases: ['movie'], category: 'Activities' },
  { emoji: '🎨', code: '1f3a8', name: 'art', category: 'Activities' },

  // Travel & Places
  { emoji: '🚀', code: '1f680', name: 'rocket', aliases: ['launch'], category: 'Travel' },
  { emoji: '✈️', code: '2708', name: 'airplane', aliases: ['flight'], category: 'Travel' },
  { emoji: '🚗', code: '1f697', name: 'car', category: 'Travel' },
  { emoji: '🏠', code: '1f3e0', name: 'house', aliases: ['home'], category: 'Travel' },
  { emoji: '🌍', code: '1f30d', name: 'earth_africa', aliases: ['world', 'earth'], category: 'Travel' },
  { emoji: '🏖️', code: '1f3d6', name: 'beach_umbrella', aliases: ['beach'], category: 'Travel' },

  // Objects
  { emoji: '📱', code: '1f4f1', name: 'iphone', aliases: ['phone'], category: 'Objects' },
  { emoji: '💻', code: '1f4bb', name: 'computer', aliases: ['laptop'], category: 'Objects' },
  { emoji: '📷', code: '1f4f7', name: 'camera', category: 'Objects' },
  { emoji: '💡', code: '1f4a1', name: 'bulb', aliases: ['idea'], category: 'Objects' },
  { emoji: '📚', code: '1f4da', name: 'books', aliases: ['study'], category: 'Objects' },
  { emoji: '💸', code: '1f4b8', name: 'money_with_wings', aliases: ['money'], category: 'Objects' },
  { emoji: '💎', code: '1f48e', name: 'gem', aliases: ['diamond'], category: 'Objects' },
  { emoji: '🔑', code: '1f511', name: 'key', category: 'Objects' },
  { emoji: '🔒', code: '1f512', name: 'lock', category: 'Objects' },
  { emoji: '🔔', code: '1f514', name: 'bell', category: 'Objects' },

  // Symbols
  { emoji: '❤️', code: '2764', name: 'heart', aliases: ['red_heart', 'love'], category: 'Symbols' },
  { emoji: '🧡', code: '1f9e1', name: 'orange_heart', category: 'Symbols' },
  { emoji: '💛', code: '1f49b', name: 'yellow_heart', category: 'Symbols' },
  { emoji: '💚', code: '1f49a', name: 'green_heart', category: 'Symbols' },
  { emoji: '💙', code: '1f499', name: 'blue_heart', category: 'Symbols' },
  { emoji: '💜', code: '1f49c', name: 'purple_heart', category: 'Symbols' },
  { emoji: '🖤', code: '1f5a4', name: 'black_heart', category: 'Symbols' },
  { emoji: '🤍', code: '1f90d', name: 'white_heart', category: 'Symbols' },
  { emoji: '💔', code: '1f494', name: 'broken_heart', category: 'Symbols' },
  { emoji: '💕', code: '1f495', name: 'two_hearts', category: 'Symbols' },
  { emoji: '💖', code: '1f496', name: 'sparkling_heart', category: 'Symbols' },
  { emoji: '💘', code: '1f498', name: 'cupid', category: 'Symbols' },
  { emoji: '💯', code: '1f4af', name: '100', aliases: ['hundred'], category: 'Symbols' },
  { emoji: '✅', code: '2705', name: 'white_check_mark', aliases: ['check', 'done'], category: 'Symbols' },
  { emoji: '❌', code: '274c', name: 'x', aliases: ['cross'], category: 'Symbols' },
  { emoji: '⚠️', code: '26a0', name: 'warning', category: 'Symbols' },
  { emoji: '❓', code: '2753', name: 'question', category: 'Symbols' },
  { emoji: '❗', code: '2757', name: 'exclamation', category: 'Symbols' },
];

export function getTwemojiUrl(code: string): string {
  return `/emoji/twemoji/svg/${code}.svg`;
}

const EMOJI_TO_CODE = new Map<string, string>();
for (const entry of EMOJI_CATALOG) {
  EMOJI_TO_CODE.set(entry.emoji, entry.code);
}

/**
 * Converts a Unicode emoji grapheme to its Twemoji hex filename (e.g. '1f600').
 */
export function getEmojiCode(emoji: string): string {
  const known = EMOJI_TO_CODE.get(emoji);
  if (known) return known;
  const codePoints: string[] = [];
  for (const char of emoji) {
    const cp = char.codePointAt(0);
    if (cp !== undefined && cp !== 0xfe0f) {
      codePoints.push(cp.toString(16));
    }
  }
  return codePoints.join('-');
}

const SHORTCODE_TO_EMOJI = new Map<string, string>();
for (const entry of EMOJI_CATALOG) {
  SHORTCODE_TO_EMOJI.set(entry.name.toLowerCase(), entry.emoji);
  if (entry.aliases) {
    for (const alias of entry.aliases) {
      if (!SHORTCODE_TO_EMOJI.has(alias.toLowerCase())) {
        SHORTCODE_TO_EMOJI.set(alias.toLowerCase(), entry.emoji);
      }
    }
  }
}

/**
 * Replaces completed `:shortcode:` tokens in text with their Unicode emoji.
 */
export function replaceEmojiShortcodes(text: string): string {
  return text.replace(/:([a-zA-Z0-9_+-]+):/g, (full, name: string) => {
    const match = SHORTCODE_TO_EMOJI.get(name.toLowerCase());
    return match ?? full;
  });
}

/**
 * Searches the emoji catalog by name or alias, prioritizing prefix matches.
 */
export function searchEmojis(query: string, limit = 16): EmojiEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return EMOJI_CATALOG.slice(0, limit);

  const prefixMatches: EmojiEntry[] = [];
  const substringMatches: EmojiEntry[] = [];

  for (const entry of EMOJI_CATALOG) {
    const names = [entry.name, ...(entry.aliases ?? [])].map((n) => n.toLowerCase());
    if (names.some((n) => n.startsWith(q))) {
      prefixMatches.push(entry);
    } else if (names.some((n) => n.includes(q))) {
      substringMatches.push(entry);
    }
  }

  return [...prefixMatches, ...substringMatches].slice(0, limit);
}
