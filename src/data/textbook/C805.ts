import { BOOKS_BY_ID } from './books';
import { itemsFor } from './build';

const book = BOOKS_BY_ID.C805;

export const C805_ITEMS = [
  ...itemsFor(book, 1, [
    { type: 'concept', lesson: 'معرفی عددهای گویا', topic: 'عددهای گویا', origin: 'supplementary', title: 'عدد گویا چیست؟',
      body: 'هر عددی که بتوان آن را به شکل کسر a/b نوشت (با b ≠ ۰ و a، b عدد صحیح) عدد گویا است. عددهای صحیح، کسرها و اعشارهای متناهی یا متناوب همگی گویا هستند؛ مانند −۳، ۰٫۷۵ و ۲/۵.' },
    { type: 'formula', lesson: 'جمع و تفریق عددهای گویا', topic: 'عددهای گویا', origin: 'supplementary', title: 'جمع دو کسر', tex: '\\frac{a}{b}+\\frac{c}{d}=\\frac{ad+bc}{bd}',
      body: 'برای جمع کسرها ابتدا مخرج مشترک می‌گیریم.' },
    { type: 'animation', lesson: 'یادآوری عددهای صحیح', topic: 'محور اعداد', origin: 'supplementary', title: 'حرکت روی محور: (−۳) + ۲ + (−۵)', scene: 'numberLine', params: { start: -3, a: 2, b: -5 },
      body: 'جمع و تفریق عددهای صحیح را با حرکت روی محور مرور می‌کنیم.', diagram: 'محور اعداد با دو حرکت' },
    { type: 'animation', lesson: 'جمع و تفریق عددهای گویا', topic: 'نوار کسر', origin: 'supplementary', title: 'جمع کسرها: ۱/۲ + ۱/۳', scene: 'fractionBar', params: { a: 1, b: 2, c: 1, d: 3 },
      body: 'با مخرج مشترک ۶، کسرها هم‌ارز می‌شوند و جمع آن‌ها ۵/۶ است.', diagram: 'نوارهای کسر با تقسیم‌های مساوی' },
    { type: 'question', lesson: 'معرفی عددهای گویا', topic: 'عددهای گویا', origin: 'supplementary', title: 'عدد غیرگویا', qtype: 'mcq', options: ['۱/۲', '−۳', '۰٫۷۵', '√۲'], answer: '√۲', body: 'کدام عدد گویا نیست؟', hint: '√۲ اعشار متناوب ندارد.', solution: ['۱/۲، −۳ و ۰٫۷۵ را می‌توان به شکل کسر نوشت؛ √۲ گنگ است.'], skill: 'عددهای گویا' },
    { type: 'question', lesson: 'جمع و تفریق عددهای گویا', topic: 'عددهای گویا', origin: 'supplementary', title: 'جمع کسرها', qtype: 'numeric', answer: '۵/۶', alt: ['5/6'], body: 'حاصل ۲/۳ + ۱/۶ چند است؟', hint: 'مخرج مشترک ۶ است.', solution: ['۲/۳ = ۴/۶', '۴/۶ + ۱/۶ = ۵/۶'], skill: 'عددهای گویا' },
    { type: 'question', lesson: 'ضرب و تقسیم عددهای گویا', topic: 'عددهای گویا', origin: 'supplementary', title: 'ضرب کسرها', qtype: 'mcq', options: ['−۳/۲', '۳/۲', '−۲/۳', '−۲۷/۸'], answer: '−۳/۲', body: 'حاصل (−۲/۳) × (۹/۴) کدام است؟', hint: 'صورت در صورت و مخرج در مخرج ضرب می‌شود.', solution: ['(−۲×۹)/(۳×۴) = −۱۸/۱۲ = −۳/۲'], skill: 'عددهای گویا' }
  ]),
  ...itemsFor(book, 2, [
    { type: 'concept', lesson: 'تعیین عددهای اول', topic: 'اعداد اول', origin: 'supplementary', title: 'تشخیص عدد اول',
      body: 'برای تشخیص اول بودن یک عدد، کافی است بخش‌پذیری آن را بر عددهای اول کوچک‌تر یا مساوی ریشهٔ دوم آن بررسی کنیم. غربال اراتوستن روشی برای یافتن همهٔ عددهای اول تا یک حد است.' },
    { type: 'animation', lesson: 'تعیین عددهای اول', topic: 'اعداد اول', origin: 'supplementary', title: 'عددهای اول تا ۵۰', scene: 'primeSieve', params: { n: 50 },
      body: 'غربال اراتوستن: مضرب‌های ۲، ۳ و ۵ خط می‌خورند و ۱۵ عدد اول تا ۵۰ می‌ماند.', diagram: 'جدول عددها و خط روی مرکب‌ها' },
    { type: 'question', lesson: 'تعیین عددهای اول', topic: 'اعداد اول', origin: 'supplementary', title: 'کدام عدد اول است؟', qtype: 'mcq', options: ['۵۱', '۵۷', '۵۹', '۶۳'], answer: '۵۹', body: 'کدام عدد اول است؟', hint: 'هر گزینه را بر ۳، ۷ و ۱۱ تقسیم کن.', solution: ['۵۱ = ۳×۱۷، ۵۷ = ۳×۱۹، ۶۳ = ۳×۲۱', '۵۹ اول است.'], skill: 'اعداد اول' },
    { type: 'question', lesson: 'یادآوری عددهای اول', topic: 'اعداد اول', origin: 'supplementary', title: 'کوچک‌ترین عدد اول دو رقمی', qtype: 'numeric', answer: '۱۱', alt: ['11'], body: 'کوچک‌ترین عدد اول دو رقمی چند است؟', hint: 'عددهای ۱۰، ۱۱ و ۱۲ را بررسی کن.', solution: ['۱۰ مرکب است و ۱۱ اول است.'], skill: 'اعداد اول' }
  ]),
  ...itemsFor(book, 3, [
    { type: 'concept', lesson: 'چهارضلعی‌ها', topic: 'چندضلعی‌ها', origin: 'supplementary', title: 'خانوادهٔ چهارضلعی‌ها',
      body: 'متوازی‌الاضلاع چهارضلعی است که اضلاع روبه‌روی آن موازی‌اند؛ مستطیل و لوزی و مربع حالت‌های خاص متوازی‌الاضلاع‌اند. در متوازی‌الاضلاع زاویه‌های روبه‌رو برابر و زاویه‌های مجاور مکمل‌اند.' },
    { type: 'concept', lesson: 'زاویه‌های داخلی', topic: 'زاویه‌های چندضلعی', origin: 'supplementary', title: 'مجموع زاویه‌های داخلی',
      body: 'با رسم قطرها از یک رأس، هر nضلعی به n−۲ مثلث تقسیم می‌شود؛ پس مجموع زاویه‌های داخلی آن برابر (n−۲) × ۱۸۰ درجه است.' },
    { type: 'concept', lesson: 'زاویه‌های خارجی', topic: 'زاویه‌های چندضلعی', origin: 'supplementary', title: 'مجموع زاویه‌های خارجی',
      body: 'در هر چندضلعی محدب، مجموع زاویه‌های خارجی (یک زاویه از هر رأس) برابر ۳۶۰ درجه است؛ در چندضلعی منتظم هر زاویهٔ خارجی ۳۶۰ ÷ n درجه است.' },
    { type: 'formula', lesson: 'زاویه‌های داخلی', topic: 'زاویه‌های چندضلعی', origin: 'supplementary', title: 'مجموع زاویه‌های داخلی nضلعی', tex: 'S = (n-2)\\times 180^{\\circ}' },
    { type: 'animation', lesson: 'چندضلعی‌ها و تقارن', topic: 'تقارن', origin: 'supplementary', title: 'تقارن مثلث نسبت به محور yها', scene: 'symmetry',
      body: 'تقارن محوری یکی از تقارن‌های چندضلعی‌ها است.', diagram: 'مثلث و قرینهٔ آن' },
    { type: 'animation', lesson: 'توازی و تعامد', topic: 'خطوط موازی', origin: 'supplementary', title: 'دو خط موازی و خط مورب', scene: 'transversal', params: { slope: 0.6 },
      body: 'زاویه‌های متناظر و متقابل به رأس در دو خط موازی بررسی می‌شوند.', diagram: 'دو خط موازی و خط عرضی' },
    { type: 'animation', lesson: 'زاویه‌های داخلی', topic: 'زاویه‌های چندضلعی', origin: 'supplementary', title: 'زاویه‌های داخلی پنج‌ضلعی منتظم', scene: 'polygonAngles', params: { n: 5 },
      body: 'پنج‌ضلعی به ۳ مثلث تقسیم می‌شود؛ مجموع زاویه‌های داخلی ۵۴۰ درجه و هر زاویه ۱۰۸ درجه است.', diagram: 'پنج‌ضلعی منتظم با قطرها' },
    { type: 'animation', lesson: 'زاویه‌های داخلی', topic: 'مثلث', origin: 'supplementary', title: 'مجموع زاویه‌های مثلث', scene: 'triangleSum', params: { A: 60, B: 60 },
      body: 'سه زاویهٔ مثلث روی یک خط راست کنار هم قرار می‌گیرند و ۱۸۰ درجه می‌سازند.', diagram: 'مثلث و سه زاویهٔ کنار هم' },
    { type: 'question', lesson: 'زاویه‌های داخلی', topic: 'زاویه‌های چندضلعی', origin: 'supplementary', title: 'مجموع زاویه‌های هشت‌ضلعی', qtype: 'numeric', answer: '۱۰۸۰', alt: ['1080'], body: 'مجموع زاویه‌های داخلی یک هشت‌ضلعی چند درجه است؟', hint: '(n−۲) × ۱۸۰', solution: ['(۸ − ۲) × ۱۸۰ = ۶ × ۱۸۰ = ۱۰۸۰'], skill: 'زاویه‌های چندضلعی' },
    { type: 'question', lesson: 'زاویه‌های خارجی', topic: 'زاویه‌های چندضلعی', origin: 'supplementary', title: 'زاویهٔ خارجی شش‌ضلعی منتظم', qtype: 'numeric', answer: '۶۰', alt: ['60'], body: 'هر زاویهٔ خارجی یک شش‌ضلعی منتظم چند درجه است؟', hint: '۳۶۰ ÷ n', solution: ['۳۶۰ ÷ ۶ = ۶۰'], skill: 'زاویه‌های چندضلعی' },
    { type: 'question', lesson: 'زاویه‌های خارجی', topic: 'زاویه‌های چندضلعی', origin: 'supplementary', title: 'مجموع زاویه‌های خارجی', qtype: 'mcq', options: ['۳۶۰', '۱۸۰', '۵۴۰', '۷۲۰'], answer: '۳۶۰', body: 'مجموع زاویه‌های خارجی هر چندضلعی محدب چند درجه است؟', hint: 'این مجموع به تعداد ضلع‌ها بستگی ندارد.', solution: ['مجموع زاویه‌های خارجی همیشه ۳۶۰ درجه است.'], skill: 'زاویه‌های چندضلعی' }
  ]),
  ...itemsFor(book, 4, [
    { type: 'concept', lesson: 'ساده کردن عبارت‌های جبری', topic: 'جبر', origin: 'supplementary', title: 'ساده کردن عبارت جبری',
      body: 'جمله‌های متشابه را با هم جمع می‌کنیم و ضریب‌ها را ساده می‌کنیم؛ مثلاً ۳x + ۵x = ۸x. برای حذف پرانتز از خاصیت توزیعی استفاده می‌کنیم: a(b + c) = ab + ac.' },
    { type: 'concept', lesson: 'تجزیه عبارت‌های جبری', topic: 'تجزیه', origin: 'supplementary', title: 'تجزیه با عامل مشترک',
      body: 'اگر همهٔ جمله‌های یک عبارت عامل مشترک داشته باشند، آن را بیرون از پرانتز می‌نویسیم. تجزیه، نوشتن عبارت به صورت حاصل‌ضرب است؛ مانند ۳x + ۶ = ۳(x + ۲).' },
    { type: 'formula', lesson: 'ساده کردن عبارت‌های جبری', topic: 'جبر', origin: 'supplementary', title: 'خاصیت توزیعی', tex: 'a(b+c) = ab+ac' },
    { type: 'formula', lesson: 'تجزیه عبارت‌های جبری', topic: 'تجزیه', origin: 'supplementary', title: 'عامل مشترک', tex: 'ab+ac = a(b+c)' },
    { type: 'animation', lesson: 'تجزیه عبارت‌های جبری', topic: 'تجزیه', origin: 'supplementary', title: 'تجزیهٔ ۳x + ۶', scene: 'factorTiles', params: { a: 3, k: 2 },
      body: 'کاشی‌ها را در ۳ گروه مساوی می‌چینیم؛ هر گروه x + ۲ است.', diagram: 'کاشی‌های جبری x و واحد' },
    { type: 'animation', lesson: 'معادله', topic: 'موازنه', origin: 'supplementary', title: 'حل معادلهٔ ۳x − ۲ = ۱۰', scene: 'balance', params: { a: 3, b: -2, c: 10 },
      body: 'با اضافه کردن ۲ به دو طرف: ۳x = ۱۲ و سپس تقسیم بر ۳: x = ۴.', diagram: 'ترازوی دو کفه' },
    { type: 'question', lesson: 'تجزیه عبارت‌های جبری', topic: 'تجزیه', origin: 'supplementary', title: 'تجزیهٔ عبارت', qtype: 'mcq', options: ['۴(x+۲)', '۴(x+۸)', '۴(x+۴)', '۲(x+۴)'], answer: '۴(x+۲)', body: 'تجزیهٔ عبارت ۴x + ۸ کدام است؟', hint: 'بزرگ‌ترین عامل مشترک ۴ است.', solution: ['۴x + ۸ = ۴(x + ۲)'], mistake: 'گزینهٔ ۴(x+۸) می‌شود ۴x+۳۲ و گزینهٔ ۲(x+۴) می‌شود ۲x+۸؛ پس درست نیستند.', skill: 'تجزیه' },
    { type: 'question', lesson: 'پیدا کردن مقدار یک عبارت جبری', topic: 'جبر', origin: 'supplementary', title: 'مقدار عبارت', qtype: 'numeric', answer: '۱۳', alt: ['13'], body: 'مقدار عبارت ۲x + ۵ به ازای x = ۴ چند است؟', hint: 'x را با ۴ جایگزین کن.', solution: ['۲(۴) + ۵ = ۸ + ۵ = ۱۳'], skill: 'جبر' },
    { type: 'question', lesson: 'معادله', topic: 'معادله', origin: 'supplementary', title: 'حل معادلهٔ دو مرحله‌ای', qtype: 'numeric', answer: '۴', alt: ['4'], body: 'جواب معادلهٔ ۳x − ۲ = ۱۰ چند است؟', hint: 'اول ۲ را به دو طرف اضافه کن.', solution: ['۳x = ۱۲ ⇒ x = ۴'], skill: 'معادله' },
    { type: 'question', lesson: 'تجزیه عبارت‌های جبری', topic: 'تجزیه', origin: 'supplementary', title: 'عامل مشترک', qtype: 'blank', answer: '۳', alt: ['3'], body: '۵x − ۱۵ = ۵(x − ...)؛ عدد جای خالی چند است؟', hint: '۱۵ ÷ ۵', solution: ['۵x − ۱۵ = ۵(x − ۳)'], skill: 'تجزیه' }
  ]),
  ...itemsFor(book, 5, [
    { type: 'concept', lesson: 'جمع بردارها', topic: 'بردار', origin: 'supplementary', title: 'جمع بردارها',
      body: 'دو بردار را به دو روش جمع می‌کنیم: با مؤلفه‌ها (مؤلفه‌های متناظر را جمع می‌کنیم) یا با رسم بردارها (قاعدهٔ مثلث یا متوازی‌الاضلاع).' },
    { type: 'concept', lesson: 'ضرب عدد در بردار', topic: 'بردار', origin: 'supplementary', title: 'ضرب عدد در بردار',
      body: 'از ضرب عدد k در بردار، برداری به دست می‌آید که اندازهٔ آن |k| برابر بردار اول است و اگر k منفی باشد جهتش برعکس می‌شود.' },
    { type: 'formula', lesson: 'جمع بردارها', topic: 'بردار', origin: 'supplementary', title: 'جمع بردارها با مؤلفه‌ها', tex: '\\binom{a}{b}+\\binom{c}{d}=\\binom{a+c}{b+d}' },
    { type: 'formula', lesson: 'ضرب عدد در بردار', topic: 'بردار', origin: 'supplementary', title: 'ضرب عدد در بردار', tex: 'k\\binom{a}{b}=\\binom{ka}{kb}' },
    { type: 'animation', lesson: 'جمع بردارها', topic: 'بردار', origin: 'supplementary', title: 'بردار (۳، −۴) روی صفحهٔ مختصات', scene: 'vectorCoord', params: { dx: 3, dy: -4 },
      body: 'اندازهٔ این بردار √(۹+۱۶) = ۵ است.', diagram: 'صفحهٔ مختصات با بردار و مؤلفه‌ها' },
    { type: 'question', lesson: 'جمع بردارها', topic: 'بردار', origin: 'supplementary', title: 'جمع دو بردار', qtype: 'numeric', answer: '−۲', alt: ['-2'], body: 'حاصل جمع بردارهای (۲، ۳) و (۱، −۵): مؤلفهٔ دوم چند است؟', hint: 'مؤلفه‌های دوم را جمع کن.', solution: ['۳ + (−۵) = −۲'], skill: 'بردار' },
    { type: 'question', lesson: 'ضرب عدد در بردار', topic: 'بردار', origin: 'supplementary', title: 'ضرب عدد در بردار', qtype: 'mcq', options: ['(۶، −۲)', '(۶، −۱)', '(۵، −۲)', '(۳، −۲)'], answer: '(۶، −۲)', body: 'حاصل ۲ × (۳، −۱) کدام است؟', hint: 'عدد را در هر دو مؤلفه ضرب کن.', solution: ['۲ × (۳، −۱) = (۶، −۲)'], skill: 'بردار' }
  ]),
  ...itemsFor(book, 6, [
    { type: 'concept', lesson: 'رابطهٔ فیثاغورس', topic: 'فیثاغورس', origin: 'supplementary', title: 'رابطهٔ فیثاغورس',
      body: 'در هر مثلث قائم‌الزاویه، مربع وتر برابر مجموع مربع‌های دو ضلع دیگر است: a² + b² = c². وتر ضلع روبه‌روی زاویهٔ راست است و بلندترین ضلع مثلث است.' },
    { type: 'concept', lesson: 'مثلث‌های هم‌نهشت', topic: 'هم‌نهشتی', origin: 'supplementary', title: 'حالت‌های هم‌نهشتی مثلث‌ها',
      body: 'دو مثلث هم‌نهشت‌اند اگر همهٔ ضلع‌ها و زاویه‌های متناظرشان برابر باشند. سه حالت اصلی: سه ضلع (ضلع-ضلع-ضلع)، دو ضلع و زاویهٔ بین آن‌ها (ضلع-زاویه-ضلع) و دو زاویه و ضلع بین آن‌ها (زاویه-ضلع-زاویه).' },
    { type: 'formula', lesson: 'رابطهٔ فیثاغورس', topic: 'فیثاغورس', origin: 'supplementary', title: 'قضیهٔ فیثاغورس', tex: 'a^2 + b^2 = c^2' },
    { type: 'animation', lesson: 'رابطهٔ فیثاغورس', topic: 'فیثاغورس', origin: 'supplementary', title: 'مثلث ۳-۴-۵ و مربع‌های سه ضلع', scene: 'pythagoras', params: { a: 3, b: 4 },
      body: '۹ + ۱۶ = ۲۵؛ پس وتر ۵ است.', diagram: 'مثلث قائم‌الزاویه با مربع روی هر ضلع' },
    { type: 'animation', lesson: 'مثلث‌های هم‌نهشت', topic: 'هم‌نهشتی', origin: 'supplementary', title: 'هم‌نهشتی دو مثلث با سه ضلع برابر', scene: 'congruence',
      body: 'با منطبق کردن دو مثلث می‌بینیم سه ضلع متناظر برابرند.', diagram: 'دو مثلث با علامت‌های ضلع‌های برابر' },
    { type: 'question', lesson: 'رابطهٔ فیثاغورس', topic: 'فیثاغورس', origin: 'supplementary', title: 'وتر مثلث قائم‌الزاویه', qtype: 'numeric', answer: '۱۰', alt: ['10'], body: 'در مثلث قائم‌الزاویه‌ای با ضلع‌های ۶ و ۸، طول وتر چند است؟', hint: 'c² = a² + b²', solution: ['c² = ۳۶ + ۶۴ = ۱۰۰ ⇒ c = ۱۰'], skill: 'فیثاغورس' },
    { type: 'question', lesson: 'رابطهٔ فیثاغورس', topic: 'فیثاغورس', origin: 'supplementary', title: 'ضلع مجهول', qtype: 'numeric', answer: '۱۲', alt: ['12'], body: 'در مثلث قائم‌الزاویه‌ای وتر ۱۳ و یک ضلع ۵ است؛ ضلع دیگر چند است؟', hint: 'a² = c² − b²', solution: ['a² = ۱۶۹ − ۲۵ = ۱۴۴ ⇒ a = ۱۲'], skill: 'فیثاغورس' },
    { type: 'question', lesson: 'رابطهٔ فیثاغورس', topic: 'فیثاغورس', origin: 'supplementary', title: 'سه‌تایی فیثاغورسی', qtype: 'mcq', options: ['۵، ۱۲، ۱۳', '۴، ۵، ۶', '۶، ۷، ۸', '۳، ۵، ۶'], answer: '۵، ۱۲، ۱۳', body: 'کدام سه عدد می‌توانند طول ضلع‌های یک مثلث قائم‌الزاویه باشند؟', hint: 'مجموع مربع دو عدد کوچک‌تر را با مربع عدد بزرگ مقایسه کن.', solution: ['۲۵ + ۱۴۴ = ۱۶۹ = ۱۳²'], skill: 'فیثاغورس' }
  ]),
  ...itemsFor(book, 7, [
    { type: 'concept', lesson: 'تقسیم اعداد توان‌دار', topic: 'توان', origin: 'supplementary', title: 'تقسیم اعداد توان‌دار',
      body: 'در تقسیم دو عدد توان‌دار با پایهٔ مساوی، توان مقسوم را از توان مقسوم‌علیه کم می‌کنیم: aᵐ ÷ aⁿ = aᵐ⁻ⁿ. پایه نباید صفر باشد.' },
    { type: 'concept', lesson: 'خواص ضرب و تقسیم رادیکال‌ها', topic: 'رادیکال', origin: 'supplementary', title: 'ضرب و تقسیم رادیکال‌ها',
      body: 'ریشهٔ دوم حاصل‌ضرب برابر حاصل‌ضرب ریشه‌ها و ریشهٔ دوم حاصل‌تقسیم برابر حاصل‌تقسیم ریشه‌ها است: √(ab) = √a × √b و √(a/b) = √a / √b. با این خاصیت رادیکال‌ها را ساده می‌کنیم.' },
    { type: 'formula', lesson: 'تقسیم اعداد توان‌دار', topic: 'توان', origin: 'supplementary', title: 'تقسیم توان‌های هم‌پایه', tex: 'a^m \\div a^n = a^{m-n}' },
    { type: 'formula', lesson: 'خواص ضرب و تقسیم رادیکال‌ها', topic: 'رادیکال', origin: 'supplementary', title: 'ضرب رادیکال‌ها', tex: '\\sqrt{a}\\times\\sqrt{b}=\\sqrt{ab}' },
    { type: 'animation', lesson: 'توان', topic: 'توان', origin: 'supplementary', title: '۳ به توان ۳', scene: 'powers', params: { base: 3, exp: 3 },
      body: '۳³ = ۳ × ۳ × ۳ = ۲۷.', diagram: 'کاشی‌های ضرب تکراری و نمودار رشد' },
    { type: 'animation', lesson: 'جذر تقریبی', topic: 'جذر', origin: 'supplementary', title: 'جذر تقریبی ۷۲', scene: 'root', params: { n: 72 },
      body: '۷۲ بین ۶۴ = ۸² و ۸۱ = ۹² است؛ پس √۷۲ بین ۸ و ۹ و تقریباً ۸٫۴۹ است.', diagram: 'مربع با مساحت ۷۲ و محور اعداد' },
    { type: 'animation', lesson: 'خواص ضرب و تقسیم رادیکال‌ها', topic: 'رادیکال', origin: 'supplementary', title: 'ساده کردن √۷۲', scene: 'radical', params: { n: 72 },
      body: '۷۲ = ۲³ × ۳²؛ پس √۷۲ = ۶√۲.', diagram: 'کاشی‌های عوامل اول' },
    { type: 'question', lesson: 'تقسیم اعداد توان‌دار', topic: 'توان', origin: 'supplementary', title: 'تقسیم توان‌ها', qtype: 'numeric', answer: '۸', alt: ['8'], body: 'حاصل ۲^۵ ÷ ۲^۲ چند است؟', hint: 'توان‌ها را کم کن.', solution: ['۲^(۵−۲) = ۲³ = ۸'], skill: 'توان' },
    { type: 'question', lesson: 'خواص ضرب و تقسیم رادیکال‌ها', topic: 'رادیکال', origin: 'supplementary', title: 'ساده کردن رادیکال', qtype: 'mcq', options: ['۲√۳', '۳√۲', '۴√۳', '۶'], answer: '۲√۳', body: '√۱۲ برابر کدام است؟', hint: '۱۲ = ۴ × ۳', solution: ['√۱۲ = √۴ × √۳ = ۲√۳'], skill: 'رادیکال' },
    { type: 'question', lesson: 'خواص ضرب و تقسیم رادیکال‌ها', topic: 'رادیکال', origin: 'supplementary', title: 'مقدار تقریبی رادیکال', qtype: 'numeric', answer: '۲٫۸۲', alt: ['2.82', '2/82'], body: 'اگر √۲ ≈ ۱٫۴۱ باشد، √۸ چند است؟', hint: '√۸ = ۲√۲', solution: ['√۸ = ۲√۲ ≈ ۲ × ۱٫۴۱ = ۲٫۸۲'], skill: 'رادیکال' }
  ]),
  ...itemsFor(book, 8, [
    { type: 'concept', lesson: 'میانگین داده‌ها', topic: 'آمار', origin: 'supplementary', title: 'میانگین داده‌ها',
      body: 'میانگین برابر مجموع داده‌ها تقسیم بر تعداد آن‌هاست. میانگین، عددی است که داده‌ها حول آن متعادل می‌شوند و برای مقایسهٔ دو مجموعه داده به کار می‌رود.' },
    { type: 'concept', lesson: 'بررسی حالت‌های ممکن', topic: 'احتمال', origin: 'supplementary', title: 'شمارش حالت‌های ممکن',
      body: 'برای پیدا کردن تعداد حالت‌های ممکن، حالت‌ها را منظم فهرست می‌کنیم یا از جدول و نمودار درختی استفاده می‌کنیم تا هیچ حالتی از قلم نیفتد.' },
    { type: 'formula', lesson: 'میانگین داده‌ها', topic: 'آمار', origin: 'supplementary', title: 'میانگین', tex: '\\bar{x} = \\frac{\\sum x_i}{n}' },
    { type: 'animation', lesson: 'میانگین داده‌ها', topic: 'آمار', origin: 'supplementary', title: 'میانگین داده‌های ۲، ۴، ۶، ۸ و ۱۰', scene: 'mean', params: { v1: 2, v2: 4, v3: 6, v4: 8, v5: 10 },
      body: 'جمع ۳۰ و میانگین ۶ است.', diagram: 'نمودار میله‌ای و خط میانگین' },
    { type: 'animation', lesson: 'احتمال یا اندازه‌گیری شانس', topic: 'احتمال', origin: 'supplementary', title: 'گردونهٔ ۶ قسمتی', scene: 'probability', params: { n: 6 },
      body: 'احتمال زوج آمدن ۱/۲ است.', diagram: 'گردونهٔ چرخان' },
    { type: 'question', lesson: 'میانگین داده‌ها', topic: 'آمار', origin: 'supplementary', title: 'محاسبهٔ میانگین', qtype: 'numeric', answer: '۸', alt: ['8'], body: 'میانگین داده‌های ۵، ۹، ۷ و ۱۱ چند است؟', hint: 'جمع را بر ۴ تقسیم کن.', solution: ['(۵ + ۹ + ۷ + ۱۱) ÷ ۴ = ۳۲ ÷ ۴ = ۸'], skill: 'آمار' },
    { type: 'question', lesson: 'احتمال یا اندازه‌گیری شانس', topic: 'احتمال', origin: 'supplementary', title: 'احتمال عدد بزرگ‌تر از ۴', qtype: 'numeric', answer: '۱/۳', alt: ['1/3', '2/6'], body: 'در پرتاب یک تاس، احتمال آمدن عددی بزرگ‌تر از ۴ چند است؟', hint: 'حالت‌های مطلوب ۵ و ۶ هستند.', solution: ['۲ حالت مطلوب از ۶ حالت: ۲/۶ = ۱/۳'], skill: 'احتمال' }
  ]),
  ...itemsFor(book, 9, [
    { type: 'concept', lesson: 'زاویه‌های مرکزی', topic: 'دایره', origin: 'supplementary', title: 'زاویهٔ مرکزی',
      body: 'زاویه‌ای که رأس آن مرکز دایره است، زاویهٔ مرکزی نام دارد و اندازهٔ آن با اندازهٔ کمان روبه‌رویش برابر است. در هر دایره زاویهٔ مرکزی ۳۶۰ درجه است.' },
    { type: 'concept', lesson: 'زاویه‌های محاطی', topic: 'دایره', origin: 'supplementary', title: 'زاویهٔ محاطی',
      body: 'زاویه‌ای که رأس آن روی دایره و دو ضلعش وترهای دایره باشند، زاویهٔ محاطی است. اندازهٔ زاویهٔ محاطی نصف اندازهٔ کمان روبه‌روی آن (و نصف زاویهٔ مرکزی متناظر) است.' },
    { type: 'formula', lesson: 'زاویه‌های محاطی', topic: 'دایره', origin: 'supplementary', title: 'رابطهٔ زاویهٔ محاطی و مرکزی', tex: '\\angle ACB = \\frac{1}{2}\\,\\angle AOB' },
    { type: 'animation', lesson: 'زاویه‌های محاطی', topic: 'دایره', origin: 'supplementary', title: 'زاویهٔ مرکزی ۱۲۰ درجه و زاویهٔ محاطی آن', scene: 'circle', params: { deg: 120, r: 3 },
      body: 'زاویهٔ محاطی متناظر با کمان ۱۲۰ درجه، ۶۰ درجه است.', diagram: 'دایره با زاویهٔ مرکزی و محاطی' },
    { type: 'question', lesson: 'زاویه‌های محاطی', topic: 'دایره', origin: 'supplementary', title: 'زاویهٔ محاطی از زاویهٔ مرکزی', qtype: 'numeric', answer: '۵۰', alt: ['50'], body: 'اگر زاویهٔ مرکزی ۱۰۰ درجه باشد، زاویهٔ محاطی متناظر چند درجه است؟', hint: 'نصف زاویهٔ مرکزی.', solution: ['۱۰۰ ÷ ۲ = ۵۰'], skill: 'دایره' },
    { type: 'question', lesson: 'زاویه‌های محاطی', topic: 'دایره', origin: 'supplementary', title: 'زاویهٔ محاطی روی قطر', qtype: 'mcq', options: ['۹۰', '۱۸۰', '۴۵', '۶۰'], answer: '۹۰', body: 'زاویهٔ محاطی که کمانی با زاویهٔ مرکزی ۱۸۰ درجه را ببیند چند درجه است؟', hint: 'نصف ۱۸۰.', solution: ['۱۸۰ ÷ ۲ = ۹۰؛ زاویهٔ محاطی روی قطر قائمه است.'], skill: 'دایره' }
  ])
];
