export const worlds = [
 ['foliage','همزة','Hamza','#48d597','M0 80 Q36 8 100 12 Q89 88 0 80 M0 80L74 32'],
 ['winter','الشتاء','Winter','#8edcff','M50 0V100M7 25L93 75M7 75L93 25M32 10L50 28L68 10M32 90L50 72L68 90'],
 ['spring','الربيع','Spring','#ffa5c6','M50 50C0 -12 100 -12 50 50C112 0 112 100 50 50C100 112 0 112 50 50C-12 100 -12 0 50 50'],
 ['summer','الصيف','Summer','#ffca68','M5 50H95M20 50A30 30 0 0 1 80 50M0 65Q25 50 50 65T100 65M0 80Q25 65 50 80T100 80'],
 ['autumn','الخريف','Autumn','#f89651','M50 98V20M50 80L6 54L23 52L10 28L38 42L50 4L62 42L90 28L77 52L94 54Z'],
 ['egyptian','الحضارة المصرية القديمة','Ancient Egyptian Civilization','#eabd68','M30 100V40L8 12Q50 35 92 12L70 40V100M25 40H75M25 48H75M42 50V100M58 50V100M50 22V0'],
 ['islamic','الزخرفة الإسلامية','Islamic','#52e0ca','M50 0L85 15L100 50L85 85L50 100L15 85L0 50L15 15Z M15 15H85V85H15Z M50 0L100 50L50 100L0 50Z'],
 ['glass','زجاج','Glass','#b3bcff','M50 0L100 36L65 94L8 78L0 30ZM0 30L65 94L50 0L8 78L100 36Z'],
 ['minecraft','ماينكرافت','Minecraft','#a1df66','M0 0H100V100H0ZM0 25H25V45H50V22H75V35H100M15 62H34V82H15Z'],
 ['lego','ليجو','LEGO','#ffcb49','M0 20H100V80H0ZM15 20V8H35V20M65 20V8H85V20M10 60H90'],
 ['retro95','ريترو','Retro','#65d9ed','M0 10H100V90H0ZM0 30H100M80 15L90 25M90 15L80 25M12 44L26 55L12 66M34 70H60'],
 ['roblox','روبلوكس','Roblox','#ff776e','M20 0L100 20L80 100L0 80ZM40 34L66 40L60 66L34 60Z']
].map(([id,nameAr,nameEn,color,path])=>({id,nameAr,nameEn,color,path,descEn:nameEn,descAr:nameAr,tagEn:'Studio',tagAr:'همزة'}));
