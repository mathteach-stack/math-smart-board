import { BOOKS_BY_ID } from './books';
import { itemsFor } from './build';

const book = BOOKS_BY_ID.C823;

export const C823_ITEMS = [
  ...itemsFor(book, 1, [
    { type: 'concept', lesson: 'عددهای گویا', topic: 'عددهای گویا', origin: 'supplementary', title: 'محاسبات عددهای گویا',
      body: 'در جمع و تفریق عددهای گویا مخرج مشترک می‌گیریم و در ضرب، صورت‌ها و مخرج‌ها را در هم ضرب می‌کنیم. در تقسیم، کسر دوم را معکوس و سپس ضرب می‌کنیم.' },
    { type: 'animation', lesson: 'عددهای گویا', topic: 'نوار کسر', origin: 'supplementary', title: 'جمع کسرها: ۲/۳ + ۱/۴', scene: 'fractionBar', params: { a: 2, b: 3, c: 1, d: 4 },
      body: 'مخرج مشترک ۱۲ است؛ ۸/۱۲ + ۳/۱۲ = ۱۱/۱۲.', diagram: 'نوارهای کسر با تقسیم‌های مساوی' },
    { type: 'question', lesson: 'عددهای گویا', topic: 'عددهای گویا', origin: 'supplementary', title: 'تقسیم کسرها', qtype: 'numeric', answer: '۲', alt: ['2'], body: 'حاصل ۳/۴ ÷ ۳/۸ چند است؟', hint: 'کسر دوم را معکوس کن و ضرب کن.', solution: ['(۳/۴) × (۸/۳) = ۲۴/۱۲ = ۲'], skill: 'عددهای گویا' },
    { type: 'question', lesson: 'یادآوری عددهای صحیح', topic: 'عددهای صحیح', origin: 'supplementary', title: 'جمع و تفریق عددهای صحیح', qtype: 'numeric', answer: '−۵', alt: ['-5'], body: 'حاصل (−۱۲) + ۷ چند است؟', hint: 'روی محور ۷ واحد به راست برو.', solution: ['−۱۲ + ۷ = −۵'], skill: 'عددهای صحیح' }
  ]),
  ...itemsFor(book, 2, [
    { type: 'animation', lesson: 'تعیین عددهای اول', topic: 'اعداد اول', origin: 'supplementary', title: 'غربال اعداد اول تا ۵۰', scene: 'primeSieve', params: { n: 50 },
      body: '۱۵ عدد اول تا ۵۰ وجود دارد.', diagram: 'جدول عددها با خط روی مرکب‌ها' },
    { type: 'question', lesson: 'تعیین عددهای اول', topic: 'اعداد اول', origin: 'supplementary', title: 'کدام عدد مرکب است؟', qtype: 'mcq', options: ['۹۱', '۹۷', '۸۹', '۸۳'], answer: '۹۱', body: 'کدام عدد مرکب است؟', hint: 'یکی از گزینه‌ها بر ۷ و ۱۳ بخش‌پذیر است.', solution: ['۹۱ = ۷ × ۱۳؛ بقیه اول‌اند.'], skill: 'اعداد اول' },
    { type: 'question', lesson: 'ماشین کانوِی', topic: 'اعداد اول', origin: 'supplementary', title: 'عدد مرکب بعدی', qtype: 'numeric', answer: '۹', alt: ['9'], body: 'کوچک‌ترین عدد مرکب فرد چند است؟', hint: 'عددهای فرد را از ۳ به بعد بررسی کن.', solution: ['۹ = ۳ × ۳'], skill: 'اعداد اول' }
  ]),
  ...itemsFor(book, 3, [
    { type: 'concept', lesson: 'زاویه‌های داخلی و خارجی', topic: 'زاویه‌های چندضلعی', origin: 'supplementary', title: 'زاویه‌های چندضلعی منتظم',
      body: 'در هر nضلعی، مجموع زاویه‌های داخلی (n−۲)×۱۸۰ درجه و مجموع زاویه‌های خارجی ۳۶۰ درجه است. در چندضلعی منتظم همهٔ زاویه‌های داخلی برابرند و هر زاویهٔ خارجی ۳۶۰/n درجه است.' },
    { type: 'animation', lesson: 'زاویه‌های داخلی و خارجی', topic: 'زاویه‌های چندضلعی', origin: 'supplementary', title: 'زاویه‌های داخلی شش‌ضلعی منتظم', scene: 'polygonAngles', params: { n: 6 },
      body: 'مجموع زاویه‌های داخلی ۷۲۰ درجه و هر زاویه ۱۲۰ درجه است.', diagram: 'شش‌ضلعی منتظم با قطرها' },
    { type: 'question', lesson: 'زاویه‌های داخلی و خارجی', topic: 'زاویه‌های چندضلعی', origin: 'supplementary', title: 'زاویهٔ داخلی ده‌ضلعی منتظم', qtype: 'numeric', answer: '۱۴۴', alt: ['144'], body: 'هر زاویهٔ داخلی یک ده‌ضلعی منتظم چند درجه است؟', hint: '((n−۲)×۱۸۰) ÷ n', solution: ['(۸ × ۱۸۰) ÷ ۱۰ = ۱۴۴۰ ÷ ۱۰ = ۱۴۴'], skill: 'زاویه‌های چندضلعی' },
    { type: 'question', lesson: 'چهارضلعی‌ها', topic: 'چهارضلعی‌ها', origin: 'supplementary', title: 'زاویه‌های متوازی‌الاضلاع', qtype: 'numeric', answer: '۱۱۰', alt: ['110'], body: 'در متوازی‌الاضلاعی یک زاویه ۷۰ درجه است؛ زاویهٔ مجاور آن چند درجه است؟', hint: 'زاویه‌های مجاور متوازی‌الاضلاع مکمل‌اند.', solution: ['۱۸۰ − ۷۰ = ۱۱۰'], skill: 'چهارضلعی‌ها' }
  ]),
  ...itemsFor(book, 4, [
    { type: 'animation', lesson: 'تجزیه عبارت‌های جبری', topic: 'تجزیه', origin: 'supplementary', title: 'تجزیهٔ ۴x + ۱۲', scene: 'factorTiles', params: { a: 4, k: 3 },
      body: '۴x + ۱۲ = ۴(x + ۳).', diagram: 'کاشی‌های جبری x و واحد' },
    { type: 'animation', lesson: 'تجزیه عبارت‌های جبری', topic: 'اتحادها', origin: 'supplementary', title: 'تفاضل دو مربع با a = ۵ و b = ۳', scene: 'diffSquares', params: { a: 5, b: 3 },
      body: 'x² − ۹ = (x−۳)(x+۳) و ۲۵ − ۹ = ۱۶.', diagram: 'مربع بزرگ منهای مربع گوشه' },
    { type: 'animation', lesson: 'معادله', topic: 'موازنه', origin: 'supplementary', title: 'حل معادلهٔ ۳x + ۴ = ۱۹', scene: 'balance', params: { a: 3, b: 4, c: 19 },
      body: 'کم کردن ۴ از دو طرف: ۳x = ۱۵ و تقسیم بر ۳: x = ۵.', diagram: 'ترازوی دو کفه' },
    { type: 'question', lesson: 'تجزیه عبارت‌های جبری', topic: 'اتحادها', origin: 'supplementary', title: 'اتحاد مزدوج', qtype: 'numeric', answer: '۱۶', alt: ['16'], body: 'حاصل (x + ۴)² − (x − ۴)² به ازای x = ۱ چند است؟', hint: 'تفاضل دو مربع: (A−B)(A+B) یا بسط بده.', solution: ['(x+۴)² − (x−۴)² = ۱۶x = ۱۶'], skill: 'اتحادها' },
    { type: 'question', lesson: 'معادله', topic: 'معادله', origin: 'supplementary', title: 'حل معادله', qtype: 'numeric', answer: '۵', alt: ['5'], body: 'جواب معادلهٔ ۳x + ۴ = ۱۹ چند است؟', hint: 'اول ۴ را از دو طرف کم کن.', solution: ['۳x = ۱۵ ⇒ x = ۵'], skill: 'معادله' }
  ]),
  ...itemsFor(book, 5, [
    { type: 'animation', lesson: 'کاربردهایی از بردارها', topic: 'بردار', origin: 'supplementary', title: 'بردار (۴، ۳) و کاربرد آن', scene: 'vectorCoord', params: { dx: 4, dy: 3 },
      body: 'جابه‌جایی ۴ واحد راست و ۳ واحد بالا؛ اندازهٔ جابه‌جایی ۵ است.', diagram: 'صفحهٔ مختصات با بردار و مؤلفه‌ها' },
    { type: 'question', lesson: 'کاربردهایی از بردارها', topic: 'بردار', origin: 'supplementary', title: 'اندازهٔ بردار', qtype: 'numeric', answer: '۱۳', alt: ['13'], body: 'اندازهٔ بردار (۱۲، ۵) چند است؟', hint: 'قضیهٔ فیثاغورس: √(a²+b²)', solution: ['√(۱۴۴ + ۲۵) = √۱۶۹ = ۱۳'], skill: 'بردار' }
  ]),
  ...itemsFor(book, 6, [
    { type: 'animation', lesson: 'رابطهٔ فیثاغورس', topic: 'فیثاغورس', origin: 'supplementary', title: 'مثلث ۵-۱۲-۱۳ و مربع‌های سه ضلع', scene: 'pythagoras', params: { a: 5, b: 12 },
      body: '۲۵ + ۱۴۴ = ۱۶۹؛ پس وتر ۱۳ است.', diagram: 'مثلث قائم‌الزاویه با مربع روی هر ضلع' },
    { type: 'animation', lesson: 'مثلث‌های هم‌نهشت', topic: 'هم‌نهشتی', origin: 'supplementary', title: 'هم‌نهشتی دو مثلث با حالت ضلع-ضلع-ضلع', scene: 'congruence',
      body: 'سه ضلع متناظر برابرند؛ دو مثلث هم‌نهشت‌اند.', diagram: 'دو مثلث با علامت ضلع‌های برابر' },
    { type: 'question', lesson: 'رابطهٔ فیثاغورس', topic: 'فیثاغورس', origin: 'supplementary', title: 'وتر مثلث قائم‌الزاویه', qtype: 'numeric', answer: '۱۵', alt: ['15'], body: 'وتر مثلث قائم‌الزاویه‌ای با ضلع‌های ۹ و ۱۲ چند است؟', hint: 'c² = a² + b²', solution: ['c² = ۸۱ + ۱۴۴ = ۲۲۵ ⇒ c = ۱۵'], skill: 'فیثاغورس' },
    { type: 'question', lesson: 'رابطهٔ فیثاغورس', topic: 'فیثاغورس', origin: 'supplementary', title: 'ضلع مجهول', qtype: 'numeric', answer: '۲۴', alt: ['24'], body: 'در مثلث قائم‌الزاویه‌ای وتر ۲۶ و یک ضلع ۱۰ است؛ ضلع دیگر چند است؟', hint: 'a² = c² − b²', solution: ['a² = ۶۷۶ − ۱۰۰ = ۵۷۶ ⇒ a = ۲۴'], skill: 'فیثاغورس' }
  ]),
  ...itemsFor(book, 7, [
    { type: 'concept', lesson: 'اعداد رادیکالی', topic: 'رادیکال', origin: 'supplementary', title: 'ساده کردن و مقایسهٔ رادیکال‌ها',
      body: 'رادیکال را با بیرون آوردن مربع کامل‌ها ساده می‌کنیم؛ مثلاً √۵۰ = ۵√۲. برای جمع رادیکال‌ها باید قسمت رادیکالی یکسان باشد و برای مقایسهٔ دو رادیکال می‌توان مربع‌هایشان را مقایسه کرد.' },
    { type: 'animation', lesson: 'اعداد رادیکالی', topic: 'رادیکال', origin: 'supplementary', title: 'ساده کردن √۵۰', scene: 'radical', params: { n: 50 },
      body: '۵۰ = ۲ × ۵²؛ پس √۵۰ = ۵√۲ ≈ ۷٫۰۷.', diagram: 'کاشی‌های عوامل اول' },
    { type: 'animation', lesson: 'توان', topic: 'توان', origin: 'supplementary', title: 'توان ۳ به توان ۴', scene: 'powers', params: { base: 3, exp: 4 },
      body: '۳⁴ = ۸۱.', diagram: 'کاشی‌های ضرب تکراری و نمودار رشد' },
    { type: 'question', lesson: 'اعداد رادیکالی', topic: 'رادیکال', origin: 'supplementary', title: 'ضرب رادیکال‌ها', qtype: 'numeric', answer: '۶', alt: ['6'], body: 'حاصل √۲ × √۱۸ چند است؟', hint: '√a × √b = √(ab)', solution: ['√(۲ × ۱۸) = √۳۶ = ۶'], skill: 'رادیکال' },
    { type: 'question', lesson: 'اعداد رادیکالی', topic: 'رادیکال', origin: 'supplementary', title: 'مقایسهٔ رادیکال‌ها', qtype: 'mcq', options: ['۲√۵', '√۱۵', '۳√۲', '√۱۸'], answer: '۲√۵', body: 'کدام عدد بزرگ‌تر است؟', hint: 'مربع هر کدام را مقایسه کن.', solution: ['(۲√۵)² = ۴ × ۵ = ۲۰', '(√۱۵)² = ۱۵', '(۳√۲)² = ۹ × ۲ = ۱۸', '(√۱۸)² = ۱۸', 'پس ۲√۵ بزرگ‌تر است.'], skill: 'رادیکال' }
  ]),
  ...itemsFor(book, 8, [
    { type: 'animation', lesson: 'دسته‌بندی داده‌ها و میانگین', topic: 'آمار', origin: 'supplementary', title: 'میانگین داده‌های ۳، ۵، ۷، ۹ و ۱۱', scene: 'mean', params: { v1: 3, v2: 5, v3: 7, v4: 9, v5: 11 },
      body: 'جمع ۳۵ و میانگین ۷ است.', diagram: 'نمودار میله‌ای و خط میانگین' },
    { type: 'animation', lesson: 'احتمال یا اندازه‌گیری شانس', topic: 'احتمال', origin: 'supplementary', title: 'گردونهٔ ۱۰ قسمتی', scene: 'probability', params: { n: 10 },
      body: '۵ قسمت زوج از ۱۰ قسمت؛ احتمال ۱/۲.', diagram: 'گردونهٔ چرخان' },
    { type: 'question', lesson: 'دسته‌بندی داده‌ها و میانگین', topic: 'آمار', origin: 'supplementary', title: 'اثر دادهٔ پرت بر میانگین', qtype: 'numeric', answer: '۶', alt: ['6'], body: 'داده‌های ۲، ۴، ۶ و ۸ میانگین ۵ دارند. اگر دادهٔ ۱۰ هم اضافه شود، میانگین چند می‌شود؟', hint: 'جمع داده‌های قبلی ۲۰ است؛ جمع جدید و تعداد جدید را حساب کن.', solution: ['جمع قبلی: ۲ + ۴ + ۶ + ۸ = ۲۰', 'با اضافه شدن ۱۰: جمع = ۳۰ و تعداد = ۵', 'میانگین = ۳۰ ÷ ۵ = ۶'], mistake: 'اگر فقط میانگین قبلی را با ۱۰ جمع و میانگین بگیریم اشتباه می‌شود؛ باید از جمع داده‌ها شروع کرد.', skill: 'آمار' }
  ]),
  ...itemsFor(book, 9, [
    { type: 'concept', lesson: 'زاویهٔ مرکزی و زاویهٔ محاطی', topic: 'دایره', origin: 'supplementary', title: 'زاویهٔ مرکزی و محاطی',
      body: 'زاویهٔ مرکزی با کمان روبه‌روی خود برابر است و زاویهٔ محاطی نصف کمان روبه‌روی خود است. پس هر زاویهٔ محاطی نصف زاویهٔ مرکزی متناظر با همان کمان است.' },
    { type: 'animation', lesson: 'زاویهٔ مرکزی و زاویهٔ محاطی', topic: 'دایره', origin: 'supplementary', title: 'زاویهٔ مرکزی ۱۴۰ درجه و زاویهٔ محاطی آن', scene: 'circle', params: { deg: 140, r: 4 },
      body: 'زاویهٔ محاطی متناظر ۷۰ درجه است.', diagram: 'دایره با زاویهٔ مرکزی و محاطی' },
    { type: 'question', lesson: 'زاویهٔ مرکزی و زاویهٔ محاطی', topic: 'دایره', origin: 'supplementary', title: 'از محاطی به مرکزی', qtype: 'numeric', answer: '۷۰', alt: ['70'], body: 'زاویهٔ محاطی ۳۵ درجه است؛ زاویهٔ مرکزی متناظر چند درجه است؟', hint: 'مرکزی دو برابر محاطی است.', solution: ['۳۵ × ۲ = ۷۰'], skill: 'دایره' },
    { type: 'question', lesson: 'خط و دایره', topic: 'دایره', origin: 'supplementary', title: 'خط و دایره', qtype: 'mcq', options: ['مماس', 'قاطع', 'وتر', 'قطر'], answer: 'مماس', body: 'خطی که دایره را در فقط یک نقطه قطع می‌کند چه نام دارد؟', hint: 'این خط بر شعاع محل تماس عمود است.', solution: ['خط مماس دایره را در یک نقطه قطع می‌کند.'], skill: 'دایره' }
  ])
];
