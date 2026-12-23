// بيانات أولية مشتركة بين SQLite و Supabase (تُزرع عند بدء الخادم وتُولَّد منها SQL في schema.sql)
export const GIFTS = [
  { id: 'rose_red', name: 'وردة حمراء', kind: 'flower', description: 'وردة تقول كل شيء', art: 'g_rose', effect: 'petals', sort: 1 },
  { id: 'bouquet', name: 'باقة ورد', kind: 'flower', description: 'باقة من أجمل الزهور', art: 'g_bouquet', effect: 'petals', sort: 2 },
  { id: 'tulip', name: 'توليب وردي', kind: 'flower', description: 'هدوء وحنان', art: 'g_tulip', effect: 'petals', sort: 3 },
  { id: 'box_gold', name: 'صندوق ذهبي', kind: 'box', description: 'مفاجأة داخل صندوق', art: 'g_box', effect: 'confetti', sort: 4 },
  { id: 'box_heart', name: 'صندوق القلب', kind: 'box', description: 'قلب صغير مغلّف', art: 'g_heartbox', effect: 'hearts', sort: 5 },
  { id: 'card_star', name: 'بطاقة نجمة', kind: 'card', description: 'بطاقة تحمل أمنية', art: 'g_starcard', effect: 'stars', sort: 6 },
  { id: 'frame_gold', name: 'إطار ذهبي', kind: 'frame', description: 'إطار فاخر لصورتك', art: 'g_frame_gold', effect: null, sort: 7 },
  { id: 'frame_neon', name: 'إطار نيون', kind: 'frame', description: 'توهج نيون حول صورتك', art: 'g_frame_neon', effect: null, sort: 8 },
  { id: 'bg_stars', name: 'خلفية النجوم', kind: 'background', description: 'خلفية شات ليلية', art: 'g_bg_stars', effect: null, sort: 9 },
  { id: 'bg_sunset', name: 'خلفية الغروب', kind: 'background', description: 'خلفية شات دافئة', art: 'g_bg_sunset', effect: null, sort: 10 },
  { id: 'badge_heart', name: 'شارة القلب', kind: 'badge', description: 'تظهر بجانب اسمك', art: 'g_badge_heart', effect: null, sort: 11 },
  { id: 'badge_crown', name: 'شارة التاج', kind: 'badge', description: 'للملوك والملكات', art: 'g_badge_crown', effect: null, sort: 12 },
  { id: 'fx_hearts', name: 'مطر القلوب', kind: 'effect', description: 'قلوب تتساقط عند الاستلام', art: 'g_fx_hearts', effect: 'hearts', sort: 13 },
  { id: 'fx_confetti', name: 'قصاصات الاحتفال', kind: 'effect', description: 'احتفال ملوّن عند الاستلام', art: 'g_fx_confetti', effect: 'confetti', sort: 14 },
];

export const ACHIEVEMENTS = [
  { id: 'first_session', title: 'البداية', description: 'أول جلسة خاصة لك', icon: 'heart', sort: 1 },
  { id: 'first_game', title: 'لاعب جديد', description: 'أكملت أول لعبة', icon: 'gamepad', sort: 2 },
  { id: 'first_win', title: 'أول فوز', description: 'فزت في لعبة', icon: 'trophy', sort: 3 },
  { id: 'win_5', title: 'بطل', description: 'خمس انتصارات', icon: 'crown', sort: 4 },
  { id: 'games_10', title: 'مدمن ألعاب', description: 'أكملت عشر ألعاب', icon: 'star', sort: 5 },
  { id: 'first_gift', title: 'كريم', description: 'أرسلت أول هدية', icon: 'gift', sort: 6 },
  { id: 'first_card', title: 'رومانسي', description: 'أرسلت أول بطاقة حب', icon: 'mail', sort: 7 },
  { id: 'artist', title: 'فنان', description: 'حفظت رسمة مشتركة', icon: 'brush', sort: 8 },
  { id: 'mind_reader', title: 'قارئ أفكار', description: 'عرفت 6 إجابات صحيحة في "من يعرف الآخر"', icon: 'sparkle', sort: 9 },
];
