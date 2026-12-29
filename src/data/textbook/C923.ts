import { BOOKS_BY_ID } from './books';
import { itemsFor } from './build';

const book = BOOKS_BY_ID.C923;

export const C923_ITEMS = [
  ...itemsFor(book, 1, [
    { type: 'animation', lesson: 'اجتماع، اشتراک و تفاضل مجموعه‌ها', topic: 'عملیات مجموعه‌ها', origin: 'supplementary', title: 'اجتماع و اشتراک دو مجموعه با نمودار ون', scene: 'setVenn', params: { a: 4, b: 2, c: 3 },
      body: 'n(A ∪ B) = ۴ + ۲ + ۳ = ۹ و n(A ∩ B) = ۲.', diagram: 'نمودار ون دو مجموعه' },
    { type: 'question', lesson: 'اجتماع، اشتراک و تفاضل مجموعه‌ها', topic: 'عملیات مجموعه‌ها', origin: 'supplementary', title: 'تعداد اعضای اشتراک', qtype: 'numeric', answer: '۴', alt: ['4'], body: 'اگر n(A) = ۱۰، n(B) = ۷ و n(A ∪ B) = ۱۳ باشد، n(A ∩ B) چند است؟', hint: 'n(A ∩ B) = n(A) + n(B) − n(A ∪ B)', solution: ['۱۰ + ۷ − ۱۳ = ۴'], skill: 'مجموعه' },
    { type: 'question', lesson: 'اجتماع، اشتراک و تفاضل مجموعه‌ها', topic: 'عملیات مجموعه‌ها', origin: 'supplementary', title: 'اجتماع دو مجموعه', qtype: 'mcq', options: ['{۱، ۲، ۳}', '{۲}', '{۱، ۳}', '∅'], answer: '{۱، ۲، ۳}', body: 'اجتماع دو مجموعهٔ {۱، ۲} و {۲، ۳} کدام است؟', hint: 'همهٔ اعضای دو مجموعه بدون تکرار.', solution: ['{۱، ۲} ∪ {۲، ۳} = {۱، ۲، ۳}'], skill: 'مجموعه' },
    { type: 'question', lesson: 'نمایش مجموعه‌ها با نمادهای ریاضی', topic: 'مجموعه', origin: 'supplementary', title: 'زیرمجموعه', qtype: 'truefalse', answer: 'درست', alt: ['صحیح', 'true'], body: 'مجموعهٔ {۱، ۲} زیرمجموعهٔ {۱، ۲، ۳} است.', hint: 'همهٔ اعضای مجموعهٔ اول در مجموعهٔ دوم هستند.', solution: ['۱ و ۲ هر دو در {۱، ۲، ۳} هستند؛ پس زیرمجموعه است.'], skill: 'مجموعه' }
  ]),
  ...itemsFor(book, 2, [
    { type: 'animation', lesson: 'اعداد حقیقی', topic: 'عددهای حقیقی', origin: 'supplementary', title: 'جای √۲ روی محور اعداد', scene: 'root', params: { n: 2 },
      body: '√۲ ≈ ۱٫۴۱ بین ۱ و ۲ قرار دارد و گنگ است.', diagram: 'مربع با مساحت ۲ و نمایش روی محور' },
    { type: 'question', lesson: 'اعداد حقیقی', topic: 'عددهای حقیقی', origin: 'supplementary', title: 'عدد گویا', qtype: 'mcq', options: ['√۴', '√۲', 'π', '√۳'], answer: '√۴', body: 'کدام عدد گویاست؟', hint: '√۴ = ۲.', solution: ['√۴ = ۲ عددی صحیح و گویاست؛ √۲، √۳ و π گنگ‌اند.'], skill: 'عددهای حقیقی' },
    { type: 'question', lesson: 'قدر مطلق و محاسبهٔ تقریبی', topic: 'قدر مطلق', origin: 'supplementary', title: 'تفاضل قدر مطلق‌ها', qtype: 'numeric', answer: '۵', alt: ['5'], body: 'حاصل |−۹| − |۴| چند است؟', hint: 'قدر مطلق هر عدد فاصلهٔ آن تا صفر است.', solution: ['۹ − ۴ = ۵'], skill: 'قدر مطلق' }
  ]),
  ...itemsFor(book, 3, [
    { type: 'concept', lesson: 'شکل‌های متشابه', topic: 'تشابه', origin: 'supplementary', title: 'نسبت تشابه و نسبت مساحت',
      body: 'در دو شکل متشابه، نسبت طول‌های متناظر برابر نسبت تشابه k است، نسبت محیط‌ها برابر k و نسبت مساحت‌ها برابر k² است. برای اثبات تشابه دو مثلث کافی است دو زاویهٔ متناظر برابر باشند.' },
    { type: 'animation', lesson: 'هم‌نهشتی مثلث‌ها', topic: 'هم‌نهشتی', origin: 'supplementary', title: 'هم‌نهشتی دو مثلث با حالت ضلع-ضلع-ضلع', scene: 'congruence',
      body: 'سه ضلع متناظر برابرند؛ پس دو مثلث روی هم منطبق می‌شوند.', diagram: 'دو مثلث با علامت ضلع‌های برابر' },
    { type: 'animation', lesson: 'شکل‌های متشابه', topic: 'تشابه', origin: 'supplementary', title: 'مثلث‌های متشابه با نسبت تشابه ۱٫۵', scene: 'similarTriangles', params: { k: 1.5 },
      body: 'ضلع‌های مثلث دوم ۱٫۵ برابر و مساحت آن ۲٫۲۵ برابر است.', diagram: 'دو مثلث قائم‌الزاویهٔ متشابه' },
    { type: 'question', lesson: 'شکل‌های متشابه', topic: 'تشابه', origin: 'supplementary', title: 'ضلع مثلث متشابه', qtype: 'numeric', answer: '۶', alt: ['6'], body: 'در دو مثلث متشابه با نسبت تشابه ۲/۳، اگر ضلع متناظر مثلث بزرگ ۹ باشد، ضلع مثلث کوچک چند است؟', hint: 'ضلع کوچک = (۲/۳) × ضلع بزرگ', solution: ['(۲/۳) × ۹ = ۶'], skill: 'تشابه' },
    { type: 'question', lesson: 'آشنایی با اثبات در هندسه', topic: 'استدلال', origin: 'supplementary', title: 'نتیجهٔ استدلال قیاسی', qtype: 'mcq', options: ['قطعی است', 'احتمالی است', 'نادرست است', 'همیشه حدس است'], answer: 'قطعی است', body: 'نتیجهٔ استدلال قیاسی (با استفاده از اصول و قضیه‌ها) چگونه است؟', hint: 'از مقدمه‌های درست به نتیجهٔ درست می‌رسد.', solution: ['در استدلال قیاسی اگر مقدمه‌ها درست باشند، نتیجه قطعاً درست است.'], skill: 'استدلال' }
  ]),
  ...itemsFor(book, 4, [
    { type: 'animation', lesson: 'توان صحیح', topic: 'توان', origin: 'supplementary', title: 'توان ۲ به توان ۵', scene: 'powers', params: { base: 2, exp: 5 },
      body: '۲⁵ = ۳۲.', diagram: 'کاشی‌های ضرب تکراری و نمودار رشد' },
    { type: 'animation', lesson: 'نماد علمی', topic: 'نماد علمی', origin: 'supplementary', title: 'نماد علمی ۶ × ۱۰⁻⁴', scene: 'scientificNotation', params: { mant: 6, exp: -4 },
      body: '۶ × ۱۰⁻⁴ = ۰٫۰۰۰۶؛ ممیز ۴ رقم به راست می‌رود.', diagram: 'جابه‌جایی ممیز تا ضریب بین ۱ و ۱۰' },
    { type: 'animation', lesson: 'جمع و تفریق رادیکال‌ها', topic: 'ریشه', origin: 'supplementary', title: 'ساده کردن √۹۸', scene: 'radical', params: { n: 98 },
      body: '۹۸ = ۲ × ۷²؛ پس √۹۸ = ۷√۲ ≈ ۹٫۹.', diagram: 'کاشی‌های عوامل اول' },
    { type: 'question', lesson: 'جمع و تفریق رادیکال‌ها', topic: 'ریشه', origin: 'supplementary', title: 'ساده کردن رادیکال', qtype: 'numeric', answer: '۹', alt: ['9'], body: '√۹۸ = a√b؛ حاصل a + b چند است؟', hint: '۹۸ = ۴۹ × ۲', solution: ['√۹۸ = ۷√۲ پس a = ۷ و b = ۲ و a + b = ۹'], skill: 'ریشه' },
    { type: 'question', lesson: 'توان صحیح', topic: 'توان', origin: 'supplementary', title: 'توان منفی', qtype: 'mcq', options: ['۱/۴', '−۴', '۴', '−۱/۴'], answer: '۱/۴', body: 'حاصل ۲⁻² کدام است؟', hint: 'a⁻ⁿ = ۱/aⁿ', solution: ['۲⁻² = ۱/۲² = ۱/۴'], skill: 'توان' }
  ]),
  ...itemsFor(book, 5, [
    { type: 'concept', lesson: 'چندجمله‌ای‌ها', topic: 'چندجمله‌ای', origin: 'supplementary', title: 'درجه و جمله‌های چندجمله‌ای',
      body: 'چندجمله‌ای مجموع جمله‌هایی است که توان متغیر در آن‌ها عددی صحیح و نامنفی است. بزرگ‌ترین توان متغیر، درجهٔ چندجمله‌ای است و جمله‌های متشابه را می‌توان با هم جمع کرد.' },
    { type: 'animation', lesson: 'اتحاد و تجزیه', topic: 'اتحادها', origin: 'supplementary', title: 'مدل مساحت (a+b)² با a = ۴ و b = ۳', scene: 'identityArea', params: { a: 4, b: 3 },
      body: '(۴+۳)² = ۱۶ + ۲۴ + ۹ = ۴۹.', diagram: 'مربع تقسیم‌شده به چهار بخش' },
    { type: 'animation', lesson: 'اتحاد و تجزیه', topic: 'اتحادها', origin: 'supplementary', title: 'تفاضل دو مربع با a = ۶ و b = ۴', scene: 'diffSquares', params: { a: 6, b: 4 },
      body: '۳۶ − ۱۶ = (۶−۴)(۶+۴) = ۲ × ۱۰ = ۲۰.', diagram: 'مربع بزرگ منهای مربع گوشه' },
    { type: 'animation', lesson: 'نامعادله', topic: 'نامعادله', origin: 'supplementary', title: 'حل نامعادلهٔ ۳x − ۲ ≤ ۱۰', scene: 'inequality', params: { a: 3, b: -2, c: 10 },
      body: '۳x ≤ ۱۲ پس x ≤ ۴.', diagram: 'محور اعداد با بازهٔ جواب' },
    { type: 'question', lesson: 'اتحاد و تجزیه', topic: 'اتحادها', origin: 'supplementary', title: 'ضریب x در بسط اتحاد', qtype: 'numeric', answer: '۱۰', alt: ['10'], body: 'در بسط (x + ۵)²، ضریب x چند است؟', hint: '(a+b)² = a² + 2ab + b²', solution: ['(x+۵)² = x² + ۱۰x + ۲۵؛ ضریب x برابر ۱۰ است.'], skill: 'اتحادها' },
    { type: 'question', lesson: 'اتحاد و تجزیه', topic: 'اتحادها', origin: 'supplementary', title: 'محاسبه با تفاضل مربع‌ها', qtype: 'numeric', answer: '۲۰۰', alt: ['200'], body: 'حاصل ۵۱² − ۴۹² چند است؟', hint: 'a² − b² = (a−b)(a+b)', solution: ['(۵۱−۴۹)(۵۱+۴۹) = ۲ × ۱۰۰ = ۲۰۰'], skill: 'اتحادها' },
    { type: 'question', lesson: 'نامعادله', topic: 'نامعادله', origin: 'supplementary', title: 'بزرگ‌ترین جواب صحیح', qtype: 'numeric', answer: '۴', alt: ['4'], body: 'در حل نامعادلهٔ ۳x − ۲ ≤ ۱۰، بزرگ‌ترین عدد صحیح x چند است؟', hint: 'اول x ≤ ۴ را به دست آور.', solution: ['۳x ≤ ۱۲ ⇒ x ≤ ۴؛ بزرگ‌ترین عدد صحیح ۴ است.'], skill: 'نامعادله' }
  ]),
  ...itemsFor(book, 6, [
    { type: 'animation', lesson: 'شیب و معادلهٔ خط', topic: 'شیب', origin: 'supplementary', title: 'خط y = −۱٫۵x + ۳', scene: 'slopeLine', params: { m: -1.5, b: 3 },
      body: 'عرض از مبدأ ۳ و شیب منفی است؛ خط نزولی است.', diagram: 'خط روی صفحهٔ مختصات با مثلث شیب' },
    { type: 'animation', lesson: 'دستگاه معادله‌های خطی', topic: 'دستگاه معادلات', origin: 'supplementary', title: 'تقاطع دو خط y = x + ۱ و y = −۲x + ۷', scene: 'linearSystem', params: { m1: 1, b1: 1, m2: -2, b2: 7 },
      body: 'دو خط در نقطهٔ (۲، ۳) همدیگر را قطع می‌کنند.', diagram: 'دو خط متقاطع روی صفحهٔ مختصات' },
    { type: 'question', lesson: 'شیب و معادلهٔ خط', topic: 'شیب', origin: 'supplementary', title: 'شیب خط با معادلهٔ عمومی', qtype: 'numeric', answer: '۳', alt: ['3'], body: 'شیب خط ۲y − ۶x = ۴ چند است؟', hint: 'معادله را به شکل y = mx + b بنویس.', solution: ['۲y = ۶x + ۴ ⇒ y = ۳x + ۲؛ شیب ۳ است.'], skill: 'شیب' },
    { type: 'question', lesson: 'دستگاه معادله‌های خطی', topic: 'دستگاه معادلات', origin: 'supplementary', title: 'حل دستگاه', qtype: 'numeric', answer: '۳', alt: ['3'], body: 'در دستگاه y = 2x و y = −x + 9، مقدار x چند است؟', hint: 'دو طرف را برابر قرار بده.', solution: ['۲x = −x + ۹ ⇒ ۳x = ۹ ⇒ x = ۳'], skill: 'دستگاه معادلات' }
  ]),
  ...itemsFor(book, 7, [
    { type: 'animation', lesson: 'ساده کردن عبارت‌های گویا', topic: 'عبارت‌های گویا', origin: 'supplementary', title: 'تجزیه برای ساده کردن: ۲x + ۸ = ۲(x + ۴)', scene: 'factorTiles', params: { a: 2, k: 4 },
      body: 'برای ساده کردن عبارت‌های گویا صورت و مخرج را تجزیه می‌کنیم.', diagram: 'کاشی‌های جبری' },
    { type: 'question', lesson: 'ساده کردن عبارت‌های گویا', topic: 'عبارت‌های گویا', origin: 'supplementary', title: 'ساده کردن کسر', qtype: 'mcq', options: ['x−۴', 'x+۴', 'x²−۴', 'x'], answer: 'x−۴', body: 'ساده‌شدهٔ (x² − ۱۶)/(x + ۴) کدام است؟', hint: 'x² − ۱۶ = (x−۴)(x+۴)', solution: ['(x−۴)(x+۴)/(x+۴) = x − ۴'], skill: 'عبارت‌های گویا' },
    { type: 'question', lesson: 'تقسیم چندجمله‌ای‌ها', topic: 'عبارت‌های گویا', origin: 'supplementary', title: 'باقی‌ماندهٔ تقسیم', qtype: 'numeric', answer: '۳', alt: ['3'], body: 'باقی‌ماندهٔ تقسیم (x² + ۳x + ۵) بر (x + ۱) چند است؟', hint: 'x = −۱ را در چندجمله‌ای قرار بده.', solution: ['(−۱)² + ۳(−۱) + ۵ = ۱ − ۳ + ۵ = ۳'], skill: 'عبارت‌های گویا' }
  ]),
  ...itemsFor(book, 8, [
    { type: 'concept', lesson: 'حجم و سطح کره', topic: 'کره', origin: 'supplementary', title: 'حجم و مساحت سطح کره',
      body: 'حجم کره ۴/۳ πr³ و مساحت سطح آن ۴πr² است. کره از هر جهت متقارن است و فصل مشترک آن با یک صفحه، دایره است.' },
    { type: 'concept', lesson: 'چندوجه', topic: 'چندوجهی', origin: 'supplementary', title: 'چندوجهی‌های منتظم',
      body: 'چندوجهی شکل فضایی است که وجه‌های آن چندضلعی‌اند. مکعب (۶ وجه مربعی)، چهاروجهی منتظم (۴ وجه مثلثی)، هشت‌وجهی، دوازده‌وجهی و بیست‌وجهی پنج چندوجهی منتظم‌اند. در هر چندوجهی محدب رابطهٔ اویلر برقرار است: V − E + F = ۲.' },
    { type: 'formula', lesson: 'حجم و سطح کره', topic: 'کره', origin: 'supplementary', title: 'حجم کره', tex: 'V = \\frac{4}{3}\\pi r^3' },
    { type: 'formula', lesson: 'چندوجه', topic: 'چندوجهی', origin: 'supplementary', title: 'رابطهٔ اویلر', tex: 'V - E + F = 2' },
    { type: 'animation', lesson: 'حجم هرم و مخروط', topic: 'مخروط', origin: 'supplementary', title: 'حجم مخروط با قطر ۶ و ارتفاع ۸', scene: 'solidVolume', params: { shape: 4, b: 6, h: 8 },
      body: 'r = ۳ و V = ⅓π(۹)(۸) = ۲۴π ≈ ۷۵٫۴.', diagram: 'مخروط با شعاع و ارتفاع' },
    { type: 'animation', lesson: 'سطح و حجم', topic: 'استوانه', origin: 'supplementary', title: 'حجم استوانه با قطر ۴ و ارتفاع ۶', scene: 'solidVolume', params: { shape: 2, b: 4, h: 6 },
      body: 'r = ۲ و V = π(۴)(۶) = ۲۴π ≈ ۷۵٫۴.', diagram: 'استوانه با شعاع و ارتفاع' },
    { type: 'question', lesson: 'حجم و سطح کره', topic: 'کره', origin: 'supplementary', title: 'حجم کره', qtype: 'numeric', answer: '۲۸۸', alt: ['288'], body: 'حجم کره‌ای با شعاع ۶ برابر چند π است؟', hint: 'V = ۴/۳ πr³', solution: ['V = ۴/۳ π × ۲۱۶ = ۲۸۸π'], skill: 'کره' },
    { type: 'question', lesson: 'حجم هرم و مخروط', topic: 'هرم', origin: 'supplementary', title: 'حجم هرم', qtype: 'numeric', answer: '۴۸', alt: ['48'], body: 'حجم هرمی با مساحت قاعدهٔ ۱۶ و ارتفاع ۹ چند است؟', hint: 'V = ⅓ × S_b × h', solution: ['V = ⅓ × ۱۶ × ۹ = ۴۸'], skill: 'هرم' },
    { type: 'question', lesson: 'چندوجه', topic: 'چندوجهی', origin: 'supplementary', title: 'رابطهٔ اویلر برای مکعب', qtype: 'numeric', answer: '۱۲', alt: ['12'], body: 'مکعب ۶ وجه و ۸ رأس دارد؛ چند یال دارد؟', hint: 'V − E + F = ۲', solution: ['۸ − E + ۶ = ۲ ⇒ E = ۱۲'], skill: 'چندوجهی' }
  ])
];
