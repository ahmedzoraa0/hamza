/**
 * Hamza Theme Studio Catalog — 17 Distinct Visual Themes (Dark + Light = 34 Modes).
 * Themes range from signature green identity to seasonal and atmospheric palettes while transforming
 * surface materials, supporting accent palettes, box geometry, borders, shadows, controls & typography.
 */

export const DEFAULT_SKIN = 'foliage';
export const SKIN_STORAGE_KEY = 'aaz_skin';

export const SKINS = Object.freeze([
  Object.freeze({
    id: 'foliage',
    nameEn: 'Foliage Studio',
    nameAr: 'استوديو فولييج (الافتراضي)',
    descEn: 'Signature balanced studio panels, crisp hairline borders & Plus Jakarta Sans',
    descAr: 'تصميم الاستوديو الأصلي المتوازن بحواف ناعمة وحدود دقيقة',
    tagEn: 'Default',
    tagAr: 'الافتراضي',
  }),
  Object.freeze({
    id: 'minecraft',
    nameEn: 'Minecraft Craft',
    nameAr: 'ماينكرافت (بلوكات)',
    descEn: 'Grass-block trim, cobblestone 3D beveled slots, XP-bar scrubber & blocky pixel UI',
    descAr: 'شريط عشب أخضر ومربعات حجرية بارزة وشريط خبرة بطابع ماينكرافت',
    tagEn: 'Voxel Game',
    tagAr: 'ألعاب',
  }),
  Object.freeze({
    id: 'lego',
    nameEn: 'LEGO Brick',
    nameAr: 'ليجو (مكعبات)',
    descEn: 'Glossy clickable 3D bricks, circular stud textures, green baseplate & classic brick accents',
    descAr: 'مكعبات لامعة ثلاثية الأبعاد بنقشة دوائر الليجو وألوان المكعبات الكلاسيكية',
    tagEn: 'Toy Brick',
    tagAr: 'مكعبات',
  }),
  Object.freeze({
    id: 'mario',
    nameEn: 'Super Arcade 16-Bit',
    nameAr: 'سوبر أركيد 16-Bit',
    descEn: 'Glossy cartridge buttons, pipe-green hero controls, coin-gold & castle-sky accents',
    descAr: 'أزرار ألعاب كلاسيكية لامعة بلون الأنابيب الأخضر ولمسات ذهبية وحمراء',
    tagEn: '16-Bit',
    tagAr: 'كلاسيك',
  }),
  Object.freeze({
    id: 'retro95',
    nameEn: 'Classic OS 95',
    nameAr: 'كمبيوتر كلاسيك 95',
    descEn: 'Authentic 95 teal desktop, silver-gray 3D raised/sunken bevels, green titlebars & Tahoma',
    descAr: 'سطح مكتب تسعينياتي حقيقي بنوافذ رمادية ثلاثية الأبعاد وحواف حادة',
    tagEn: 'Classic OS',
    tagAr: 'ويندوز 95',
  }),
  Object.freeze({
    id: 'terminal',
    nameEn: 'Phosphor CRT',
    nameAr: 'شاشة تيرمينال CRT',
    descEn: 'Glowing phosphor CRT monitor with scanlines in Dark Mode & green-bar ledger paper in Light',
    descAr: 'شاشة تيرمينال فوسفورية مضيئة بخطوط المسح في الداكن وورق طابعة قديم في الفاتح',
    tagEn: 'CRT Tech',
    tagAr: 'تيرمينال',
  }),
  Object.freeze({
    id: 'cyber',
    nameEn: 'Cyber Tactical HUD',
    nameAr: 'سايبر ألعاب مستقبلي',
    descEn: '45° chamfered armor corners, obsidian-navy cockpit, laser emerald & cyan HUD trim',
    descAr: 'زوايا تكتيكية مقطوعة بزاوية 45 درجة مع إضاءة خضراء وسماوية مستقبلية',
    tagEn: 'Sci-Fi HUD',
    tagAr: 'مستقبلي',
  }),
  Object.freeze({
    id: 'hifi',
    nameEn: 'Hi-Fi Stereo',
    nameAr: 'جهاز استوديو Hi-Fi',
    descEn: 'Precision brushed-aluminium faceplate, warm walnut side panels, amber VU meters and tactile transport controls',
    descAr: 'واجهة ألومنيوم مصقولة وجوانب من خشب الجوز ومؤشرات صوتية كهرمانية وأزرار تحكم دقيقة',
    tagEn: 'Hardware',
    tagAr: 'صوتيات',
  }),
  Object.freeze({
    id: 'glass',
    nameEn: 'Aura Glass',
    nameAr: 'أورا جلاس',
    descEn: 'Layered translucent acrylic, responsive light refraction and a calm emerald glass atmosphere',
    descAr: 'طبقات زجاجية شفافة وانكسارات ضوئية متفاعلة وأجواء زمردية هادئة',
    tagEn: 'Frosted',
    tagAr: 'زجاجي',
  }),
  Object.freeze({
    id: 'editorial',
    nameEn: 'Royal Forest Editorial',
    nameAr: 'كلاسيك ملكي فاخر',
    descEn: 'Ivory parchment & velvet forest green, antique gold double borders & Georgia serif type',
    descAr: 'ورق عاجي وأخضر ملكي غامق بإطارات ذهبية مزدوجة وخط كلاسيكي فاخر',
    tagEn: 'Luxury',
    tagAr: 'فاخر',
  }),
  Object.freeze({
    id: 'clay',
    nameEn: 'Soft Toy Clay',
    nameAr: 'صلصال ناعم ثلاثي الأبعاد',
    descEn: 'Puffy 3D pillow buttons with glossy top highlights, plush curves & warm coral accents',
    descAr: 'أزرار منفوخة ناعمة ثلاثية الأبعاد بإضاءة لامعة وحواف دائرية مريحة',
    tagEn: 'Clay 3D',
    tagAr: 'مجسّم',
  }),

  Object.freeze({ id:'winter', nameEn:'Winter Glass', nameAr:'شتاء بلوري', descEn:'Glacial blue, frosted glass, crystalline edges and quiet snowfall', descAr:'أزرق جليدي وزجاج متجمد وحواف بلورية وتساقط ثلجي هادئ', tagEn:'Seasonal · Winter', tagAr:'موسمي · الشتاء' }),
  Object.freeze({ id:'spring', nameEn:'Spring Bloom', nameAr:'ربيع مزهر', descEn:'Fresh botanical greens, blossom pinks, new leaves and gentle morning light', descAr:'أخضر نباتي نضر ووردي الأزهار وأوراق جديدة وضوء صباحي لطيف', tagEn:'Seasonal · Spring', tagAr:'موسمي · الربيع' }),
  Object.freeze({ id:'summer', nameEn:'Summer Solstice', nameAr:'صيف مشمس', descEn:'Sun-warmed amber, ocean teal, radiant highlights and subtle heat haze', descAr:'كهرماني دافئ وتركواز بحري ولمعان شمسي وتموجات حرارية خفيفة', tagEn:'Seasonal · Summer', tagAr:'موسمي · الصيف' }),
  Object.freeze({ id:'autumn', nameEn:'Autumn Ember', nameAr:'خريف نحاسي', descEn:'Copper, rust and maple tones with layered paper and warm wood textures', descAr:'نحاسي وقرميدي وألوان القيقب مع ملمس ورقي ودرجات خشبية دافئة', tagEn:'Seasonal · Autumn', tagAr:'موسمي · الخريف' }),
  Object.freeze({ id:'roblox', nameEn:'Roblox Block Party', nameAr:'روبلوكس المكعبات', descEn:'Toy-block geometry, bold primary accents, beveled tiles and snap-together interactions', descAr:'هندسة مكعبات مرحة وألوان أساسية وبلاطات بارزة وتفاعلات تشبه تركيب القطع', tagEn:'Block World', tagAr:'عالم المكعبات' }),
  Object.freeze({ id:'egyptian', nameEn:'Ancient Egyptian Civilization', nameAr:'الحضارة المصرية القديمة', descEn:'Papyrus, Nile blue, lapis lazuli, lotus, faience and carved architectural geometry', descAr:'بردي وأزرق النيل واللازورد واللوتس والخزف الأزرق وزخارف معمارية محفورة', tagEn:'Ancient World', tagAr:'حضارة عريقة' }),

]);

export const SKIN_IDS = new Set(SKINS.map((s) => s.id));

export function isValidSkin(skinId) {
  return typeof skinId === 'string' && SKIN_IDS.has(skinId);
}

/**
 * Skins that shipped before v1.15.0 and were retired when the seasonal worlds
 * landed. Anyone still holding one of these in storage keeps the closest match
 * instead of being reset to the default skin without notice.
 */
export const LEGACY_SKIN_MAP = Object.freeze({
  arcade: 'retro95',
  brutalist: 'editorial',
  blueprint: 'cyber',
  pebble: 'clay',
});

export function sanitizeSkin(skinId) {
  if (isValidSkin(skinId)) return skinId;
  const legacy = typeof skinId === 'string' ? LEGACY_SKIN_MAP[skinId.trim().toLowerCase()] : '';
  return legacy && isValidSkin(legacy) ? legacy : DEFAULT_SKIN;
}

export function getSkinMeta(skinId) {
  const id = sanitizeSkin(skinId);
  return SKINS.find((s) => s.id === id) || SKINS[0];
}
