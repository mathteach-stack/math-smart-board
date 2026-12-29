import { BOOKS_BY_ID } from './books';
import { itemsFor } from './build';

const book = BOOKS_BY_ID.C723;

export const C723_ITEMS = [
  ...itemsFor(book, 0, [
    { type: 'concept', topic: 'ترتیب عملیات', origin: 'supplementary', title: 'ترتیب چهار عمل اصلی',
      body: 'در محاسبهٔ عبارت‌های عددی، ابتدا پرانتز، سپس توان، بعد ضرب و تقسیم (از چپ به راست) و در پایان جمع و تفریق انجام می‌شود. رعایت این ترتیب از خطا جلوگیری می‌کند.' },
    { type: 'question', lesson: 'ترتیب چهار عمل اصلی', topic: 'ترتیب عملیات', origin: 'supplementary', title: 'ترتیب عملیات', qtype: 'numeric', answer: '۱۴', alt: ['14'], body: 'حاصل ۲ + ۳ × ۴ چند است؟', hint: 'اول ضرب انجام می‌شود.', solution: ['۳ × ۴ = ۱۲ سپس ۲ + ۱۲ = ۱۴'], mistake: 'اگر اول جمع را انجام دهیم به ۲۰ می‌رسیم که نادرست است.', skill: 'ترتیب عملیات' },
    { type: 'question', lesson: 'ترتیب چهار عمل اصلی', topic: 'ترتیب عملیات', origin: 'supplementary', title: 'اثر پرانتز', qtype: 'numeric', answer: '۲۰', alt: ['20'], body: 'حاصل (۲ + ۳) × ۴ چند است؟', hint: 'اول پرانتز.', solution: ['۵ × ۴ = ۲۰'], skill: 'ترتیب عملیات' }
  ]),
  ...itemsFor(book, 2, [
    { type: 'concept', lesson: 'معرفی عددهای علامت‌دار', topic: 'عددهای صحیح', origin: 'supplementary', title: 'عددهای علامت‌دار در زندگی واقعی',
      body: 'عددهای علامت‌دار برای نمایش دماهای زیر صفر، ارتفاع‌های پایین‌تر از سطح دریا، بدهی و حساب بانکی به کار می‌روند. جمع عددهای علامت‌دار روی محور اعداد معنا دارد و قرینهٔ هر عدد، فاصلهٔ آن را از صفر حفظ می‌کند.' },
    { type: 'animation', lesson: 'جمع و تفریق اعداد صحیح', topic: 'محور اعداد', origin: 'supplementary', title: 'جمع و تفریق: (−۴) + ۶ + (−۹)', scene: 'numberLine', params: { start: -4, a: 6, b: -9 },
      body: 'حاصل −۷ است؛ حرکت روی محور جمع عددهای علامت‌دار را روشن می‌کند.', diagram: 'محور اعداد با دو حرکت' },
    { type: 'question', lesson: 'جمع و تفریق اعداد صحیح', topic: 'عددهای صحیح', origin: 'supplementary', title: 'تفریق عددهای صحیح', qtype: 'mcq', options: ['۳', '−۳', '۱۷', '−۱۷'], answer: '۳', body: 'حاصل (−۷) − (−۱۰) چند است؟', hint: 'تفریق عدد منفی برابر جمع قرینهٔ آن است.', solution: ['(−۷) + ۱۰ = ۳'], skill: 'عددهای صحیح' },
    { type: 'question', lesson: 'ضرب و تقسیم اعداد صحیح', topic: 'عددهای صحیح', origin: 'supplementary', title: 'ضرب سه عدد', qtype: 'numeric', answer: '−۲۴', alt: ['-24'], body: 'حاصل (−۲) × ۳ × (−۴) × (−۱) چند است؟', hint: 'تعداد علامت‌های منفی فرد است.', solution: ['۲ × ۳ × ۴ × ۱ = ۲۴ و سه علامت منفی ⇒ −۲۴'], skill: 'عددهای صحیح' }
  ]),
  ...itemsFor(book, 3, [
    { type: 'concept', lesson: 'الگوهای عددی', topic: 'الگو', origin: 'supplementary', title: 'الگوهای عددی و رابطهٔ جملهٔ nام',
      body: 'در الگوهای عددی، الگو را با شمارهٔ جمله بررسی می‌کنیم. اگر اختلاف دو جملهٔ متوالی ثابت باشد، الگو حسابی است و جملهٔ nام با a₁ + (n−1)d به دست می‌آید.' },
    { type: 'animation', lesson: 'الگوهای عددی', topic: 'الگو', origin: 'supplementary', title: 'الگوی ۲، ۵، ۸، ۱۱، ...', scene: 'patternDots', params: { start: 2, diff: 3, n: 6 },
      body: 'ششمین جمله ۲ + ۵×۳ = ۱۷ است.', diagram: 'گروه‌های نقطه‌ای جمله‌ها' },
    { type: 'animation', lesson: 'معادله', topic: 'موازنه', origin: 'supplementary', title: 'حل معادلهٔ ۴x − ۵ = ۱۱', scene: 'balance', params: { a: 4, b: -5, c: 11 },
      body: 'اضافه کردن ۵ به دو طرف: ۴x = ۱۶ و تقسیم بر ۴: x = ۴.', diagram: 'ترازوی دو کفه' },
    { type: 'question', lesson: 'معادله', topic: 'معادله', origin: 'supplementary', title: 'حل معادله', qtype: 'numeric', answer: '۵', alt: ['5'], body: 'جواب معادلهٔ ۵x + ۳ = ۲۸ چند است؟', hint: 'اول ۳ را کم کن.', solution: ['۵x = ۲۵ ⇒ x = ۵'], skill: 'معادله' },
    { type: 'question', lesson: 'مقدار عددی عبارت جبری', topic: 'جبر', origin: 'supplementary', title: 'مقدار عبارت', qtype: 'numeric', answer: '۲۳', alt: ['23'], body: 'مقدار ۳x² − ۴ به ازای x = ۳ چند است؟', hint: 'اول x² را حساب کن.', solution: ['۳(۹) − ۴ = ۲۷ − ۴ = ۲۳'], skill: 'جبر' }
  ]),
  ...itemsFor(book, 4, [
    { type: 'concept', lesson: 'تبدیل‌های هندسی و هم‌نهشت', topic: 'تبدیل‌های هندسی', origin: 'supplementary', title: 'تبدیل‌های هندسی و حفظ طول',
      body: 'انتقال، تقارن و دوران «تبدیل‌های طول‌پایستار» هستند: طول ضلع‌ها و اندازهٔ زاویه‌ها را تغییر نمی‌دهند و شکل تصویر با شکل اولیه هم‌نهشت است.' },
    { type: 'animation', lesson: 'روابط بین زاویه‌ها', topic: 'زاویه', origin: 'supplementary', title: 'زاویهٔ ۱۲۰ درجه و مکمل آن', scene: 'angleRotate', params: { deg: 120 },
      body: 'زاویهٔ ۱۲۰ درجه باز است و مکمل آن ۶۰ درجه.', diagram: 'دو نیم‌خط با کمان زاویه' },
    { type: 'animation', lesson: 'تبدیل‌های هندسی و هم‌نهشت', topic: 'دوران', origin: 'supplementary', title: 'دوران ۱۸۰ درجه حول مبدأ', scene: 'rotation', params: { angle: 180 },
      body: 'در دوران ۱۸۰ درجه هر نقطه (x، y) به (−x، −y) می‌رود؛ این همان تقارن مرکزی نسبت به مبدأ است.', diagram: 'مثلث و تصویر دوران‌یافته' },
    { type: 'question', lesson: 'روابط بین پاره‌خط‌ها', topic: 'هندسه', origin: 'supplementary', title: 'نقطهٔ وسط', qtype: 'numeric', answer: '۶', alt: ['6'], body: 'طول پاره‌خط AB برابر ۱۲ است؛ فاصلهٔ نقطهٔ وسط تا A چند است؟', hint: 'نقطهٔ وسط پاره‌خط را نصف می‌کند.', solution: ['۱۲ ÷ ۲ = ۶'], skill: 'هندسه' }
  ]),
  ...itemsFor(book, 5, [
    { type: 'concept', lesson: 'شمارندهٔ اول', topic: 'اعداد اول', origin: 'supplementary', title: 'شمارندهٔ اول و تجزیه',
      body: 'هر عدد مرکب به‌طور یکتا به ضرب عامل‌های اول تجزیه می‌شود. برای یافتن شمارنده‌های اول، عدد را بر عددهای اول تقسیم می‌کنیم.' },
    { type: 'animation', lesson: 'عدد اول', topic: 'اعداد اول', origin: 'supplementary', title: 'غربال اعداد اول تا ۴۰', scene: 'primeSieve', params: { n: 40 },
      body: '۱۲ عدد اول تا ۴۰ وجود دارد.', diagram: 'جدول عددها با خط روی مرکب‌ها' },
    { type: 'animation', lesson: 'بزرگ‌ترین شمارندهٔ مشترک', topic: 'ب.م.م و ک.م.م', origin: 'supplementary', title: 'ب.م.م و ک.م.م ۲۴ و ۳۶', scene: 'gcdLcm', params: { a: 24, b: 36 },
      body: 'ب.م.م = ۱۲ و ک.م.م = ۷۲؛ ۱۲ × ۷۲ = ۲۴ × ۳۶.', diagram: 'کاشی‌های عوامل اول' },
    { type: 'question', lesson: 'بزرگ‌ترین شمارندهٔ مشترک', topic: 'ب.م.م و ک.م.م', origin: 'supplementary', title: 'حاصل‌ضرب ب.م.م و ک.م.م', qtype: 'numeric', answer: '۲۱۶', alt: ['216'], body: 'حاصل‌ضرب ب.م.م و ک.م.م دو عدد ۱۲ و ۱۸ چند است؟', hint: 'برابر حاصل‌ضرب خود دو عدد است.', solution: ['۱۲ × ۱۸ = ۲۱۶ (ب.م.م ۶ و ک.م.م ۳۶)'], skill: 'ب.م.م و ک.م.م' },
    { type: 'question', lesson: 'تمرین‌های تکمیلی', topic: 'اعداد اول', origin: 'supplementary', title: 'بزرگ‌ترین عامل اول', qtype: 'numeric', answer: '۱۳', alt: ['13'], body: 'بزرگ‌ترین شمارندهٔ اول عدد ۹۱ چند است؟', hint: '۹۱ = ۷ × ۱۳', solution: ['۹۱ = ۷ × ۱۳؛ بزرگ‌ترین عامل اول ۱۳ است.'], skill: 'اعداد اول' }
  ]),
  ...itemsFor(book, 6, [
    { type: 'concept', lesson: 'چهاروجهی منتظم', topic: 'چندوجهی', origin: 'supplementary', title: 'چهاروجهی منتظم',
      body: 'چهاروجهی منتظم شکل فضایی است که از چهار وجه مثلث متساوی‌الاضلاع ساخته شده و ۴ رأس و ۶ یال دارد. گستردهٔ آن از چهار مثلث متساوی‌الاضلاع تشکیل شده است.' },
    { type: 'concept', lesson: 'شهود فضایی', topic: 'فضای سه‌بعدی', origin: 'supplementary', title: 'شهود فضایی و گسترده',
      body: 'شهود فضایی یعنی تصور شکل سه‌بعدی از روی گستردهٔ آن و برعکس. برای ساختن شکل‌های فضایی، رابطهٔ تعداد وجه‌ها، یال‌ها و رأس‌ها را بررسی می‌کنیم.' },
    { type: 'animation', lesson: 'مکعب', topic: 'گسترده', origin: 'supplementary', title: 'گستردهٔ مکعب با یال ۴', scene: 'netUnfold', params: { a: 4 },
      body: 'حجم مکعب با یال ۴ برابر ۶۴ و مساحت کل آن ۹۶ است.', diagram: 'گستردهٔ صلیبی مکعب و مکعب کامل' },
    { type: 'animation', lesson: 'حجم و سطح', topic: 'هرم', origin: 'supplementary', title: 'حجم هرم با قاعدهٔ ۴ و ارتفاع ۶', scene: 'solidVolume', params: { shape: 3, b: 4, h: 6 },
      body: 'V = ⅓ × ۱۶ × ۶ = ۳۲.', diagram: 'هرم با قاعدهٔ مربعی' },
    { type: 'question', lesson: 'چهاروجهی منتظم', topic: 'چندوجهی', origin: 'supplementary', title: 'شمارش اجزای چهاروجهی', qtype: 'numeric', answer: '۶', alt: ['6'], body: 'چهاروجهی منتظم چند یال دارد؟', hint: 'چهار وجه مثلثی دارد و هر یال بین دو وجه مشترک است.', solution: ['چهار وجه مثلثی ۱۲ ضلع دارند؛ هر یال دو بار شمرده می‌شود: ۱۲ ÷ ۲ = ۶ یال.'], skill: 'چندوجهی' },
    { type: 'question', lesson: 'حجم و سطح', topic: 'حجم', origin: 'supplementary', title: 'حجم هرم', qtype: 'numeric', answer: '۳۲', alt: ['32'], body: 'حجم هرمی با مساحت قاعدهٔ ۱۶ و ارتفاع ۶ چند است؟', hint: 'V = ⅓ × S_b × h', solution: ['V = ⅓ × ۱۶ × ۶ = ۳۲'], skill: 'حجم' }
  ]),
  ...itemsFor(book, 7, [
    { type: 'concept', lesson: 'ساده کردن عبارت‌های توان‌دار', topic: 'توان', origin: 'supplementary', title: 'قاعده‌های توان',
      body: 'در ضرب توان‌های هم‌پایه توان‌ها جمع و در تقسیم کم می‌شوند؛ توان توان یعنی ضرب توان‌ها در هم. این قاعده‌ها ساده کردن عبارت‌های توان‌دار را ممکن می‌کنند.' },
    { type: 'animation', lesson: 'تعریف توان', topic: 'توان', origin: 'supplementary', title: 'توان ۲ به توان ۵', scene: 'powers', params: { base: 2, exp: 5 },
      body: '۲⁵ = ۳۲.', diagram: 'کاشی‌های ضرب تکراری و نمودار رشد' },
    { type: 'animation', lesson: 'جذر و ریشه', topic: 'جذر', origin: 'supplementary', title: 'جذر ۱۰۰', scene: 'root', params: { n: 100 },
      body: '√۱۰۰ = ۱۰ دقیق است.', diagram: 'مربع با مساحت ۱۰۰' },
    { type: 'question', lesson: 'محاسبهٔ عبارت توان‌دار', topic: 'توان', origin: 'supplementary', title: 'ضرب توان‌های هم‌پایه', qtype: 'numeric', answer: '۷', alt: ['7'], body: 'حاصل ۲^۴ × ۲^۳ = ۲^n؛ مقدار n چند است؟', hint: 'توان‌ها را جمع کن.', solution: ['۴ + ۳ = ۷'], skill: 'توان' },
    { type: 'question', lesson: 'جذر و ریشه', topic: 'جذر', origin: 'supplementary', title: 'جذر عدد', qtype: 'numeric', answer: '۱۲', alt: ['12'], body: 'جذر ۱۴۴ چند است؟', hint: 'کدام عدد در خودش ضرب شود ۱۴۴ می‌شود؟', solution: ['۱۲² = ۱۴۴ ⇒ √۱۴۴ = ۱۲'], skill: 'جذر' }
  ]),
  ...itemsFor(book, 8, [
    { type: 'animation', lesson: 'مختصات و تبدیل‌های هندسی', topic: 'مختصات', origin: 'supplementary', title: 'بردار (−۳، ۴) روی صفحهٔ مختصات', scene: 'vectorCoord', params: { dx: -3, dy: 4 },
      body: 'این بردار ۳ واحد چپ و ۴ واحد بالا می‌رود؛ اندازهٔ آن ۵ است.', diagram: 'صفحهٔ مختصات با بردار و مؤلفه‌ها' },
    { type: 'animation', lesson: 'مختصات و تبدیل‌های هندسی', topic: 'انتقال', origin: 'supplementary', title: 'انتقال مثلث با بردار (−۲، ۳)', scene: 'translation', params: { dx: -2, dy: 3 },
      body: 'هر رأس ۲ واحد به چپ و ۳ واحد به بالا جابه‌جا می‌شود.', diagram: 'مثلث و تصویر انتقال‌یافته' }
  ]),
  ...itemsFor(book, 9, [
    { type: 'concept', lesson: 'احتمال یا اندازه‌گیری شانس', topic: 'احتمال', origin: 'supplementary', title: 'اندازه‌گیری شانس و فراوانی نسبی',
      body: 'فراوانی نسبی یک پیشامد برابر تعداد دفعات وقوع آن تقسیم بر تعداد کل آزمایش‌هاست. با افزایش تعداد آزمایش‌ها، فراوانی نسبی به احتمال نظری نزدیک‌تر می‌شود.' },
    { type: 'animation', lesson: 'نمودارها و تفسیر نتیجه‌ها', topic: 'آمار', origin: 'supplementary', title: 'میانگین داده‌های ۵، ۵، ۸، ۱۰ و ۱۲', scene: 'mean', params: { v1: 5, v2: 5, v3: 8, v4: 10, v5: 12 },
      body: 'جمع ۴۰ و میانگین ۸ است.', diagram: 'نمودار میله‌ای و خط میانگین' },
    { type: 'question', lesson: 'احتمال یا اندازه‌گیری شانس', topic: 'احتمال', origin: 'supplementary', title: 'احتمال در پرتاب دو سکه', qtype: 'mcq', options: ['۱/۴', '۱/۲', '۱/۳', '۳/۴'], answer: '۱/۴', body: 'در پرتاب دو سکه، احتمال آمدن دو شیر چند است؟', hint: 'حالت‌های ممکن: (ش،ش)، (ش،خ)، (خ،ش)، (خ،خ).', solution: ['۱ حالت مطلوب از ۴ حالت: ۱/۴'], skill: 'احتمال' }
  ])
];
