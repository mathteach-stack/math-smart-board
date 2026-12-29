import type { TBBookMeta } from './types';

const CHAP_URL = 'http://chap.sch.ir/sites/default/files/lbooks/1405-1406';

/**
 * Six official textbooks of the 1405-1406 school year (chap.sch.ir), downloaded
 * and analysed for the textbook content library.
 *
 * C705 = ریاضی پایه هفتم (کتاب اصلی)
 * C805 = ریاضی پایه هشتم (کتاب اصلی)
 * C905 = ریاضی پایه نهم (کتاب اصلی)
 * C723 / C823 / C923 = ریاضیات تکمیلی ویژهٔ مدارس استعدادهای درخشان، پایه‌های هفتم/هشتم/نهم
 *
 * `offset` is used to convert between PDF page and printed page: pdfPage = printedPage + offset.
 */
export const TEXTBOOKS: TBBookMeta[] = [
  {
    id: 'C705', code: 'C705', title: 'ریاضی پایهٔ هفتم — دورهٔ اوّل متوسطه', shortTitle: 'ریاضی هفتم', grade: 7, kind: 'main',
    fileName: 'C705.pdf', sourceUrl: `${CHAP_URL}/555/C705.pdf`, publisher: 'سازمان پژوهش و برنامه‌ریزی آموزشی', pdfPages: 135, offset: 10,
    chapters: [
      { no: 1, title: 'راهبردهای حل مسئله', lessons: [
        { title: 'راهبردهای حل مسئله', printedPage: 1 }, { title: 'راهبرد حذف حالت‌های نامطلوب', printedPage: 4 } ] },
      { no: 2, title: 'عددهای صحیح', lessons: [
        { title: 'معرفی عددهای علامت‌دار', printedPage: 14 }, { title: 'جمع و تفریق عددهای صحیح (۱)', printedPage: 17 },
        { title: 'جمع و تفریق عددهای صحیح (۲)', printedPage: 20 }, { title: 'ضرب و تقسیم عددهای صحیح', printedPage: 23 },
        { title: 'مرور فصل ۲', printedPage: 26 } ] },
      { no: 3, title: 'جبر و معادله', lessons: [
        { title: 'الگوهای عددی', printedPage: 28 }, { title: 'عبارت‌های جبری', printedPage: 31 },
        { title: 'مقدار عددی یک عبارت جبری', printedPage: 34 }, { title: 'معادله', printedPage: 37 }, { title: 'مرور فصل ۳', printedPage: 40 } ] },
      { no: 4, title: 'هندسه و استدلال', lessons: [
        { title: 'روابط بین پاره‌خط‌ها', printedPage: 42 }, { title: 'روابط بین زاویه‌ها', printedPage: 45 },
        { title: 'تبدیل‌های هندسی (انتقال، تقارن، دوران)', printedPage: 48 }, { title: 'شکل‌های هم‌مساوی (هم‌نهشت)', printedPage: 51 },
        { title: 'مرور فصل ۴', printedPage: 54 } ] },
      { no: 5, title: 'شمارنده‌ها و اعداد اول', lessons: [
        { title: 'عدد اول', printedPage: 56 }, { title: 'شمارندهٔ اول', printedPage: 59 },
        { title: 'بزرگ‌ترین شمارندهٔ مشترک', printedPage: 62 }, { title: 'کوچک‌ترین مضرب مشترک', printedPage: 65 }, { title: 'مرور فصل ۵', printedPage: 68 } ] },
      { no: 6, title: 'سطح و حجم', lessons: [
        { title: 'حجم‌های هندسی', printedPage: 70 }, { title: 'محاسبهٔ حجم‌های منشوری', printedPage: 73 },
        { title: 'مساحت جانبی و کل', printedPage: 76 }, { title: 'حجم و سطح', printedPage: 79 }, { title: 'مرور فصل ۶', printedPage: 82 } ] },
      { no: 7, title: 'توان و جذر', lessons: [
        { title: 'تعریف توان', printedPage: 84 }, { title: 'محاسبهٔ عبارت توان‌دار', printedPage: 87 },
        { title: 'ساده کردن عبارت‌های توان‌دار', printedPage: 90 }, { title: 'جذر و ریشه', printedPage: 93 }, { title: 'مرور فصل ۷', printedPage: 96 } ] },
      { no: 8, title: 'بردار و مختصات', lessons: [
        { title: 'پاره‌خط جهت‌دار', printedPage: 98 }, { title: 'بردارهای مساوی و قرینه', printedPage: 101 },
        { title: 'مختصات', printedPage: 104 }, { title: 'بردار انتقال', printedPage: 107 }, { title: 'مرور فصل ۸', printedPage: 110 } ] },
      { no: 9, title: 'آمار و احتمال', lessons: [
        { title: 'جمع‌آوری و نمایش داده‌ها', printedPage: 112 }, { title: 'نمودارها و تفسیر نتیجه‌ها', printedPage: 115 },
        { title: 'احتمال یا اندازه‌گیری شانس', printedPage: 118 }, { title: 'احتمال و تجربه', printedPage: 121 }, { title: 'مرور فصل ۹', printedPage: 124 } ] }
    ],
    processing: {
      textPages: 133, noTextPages: [10, 135], visuallyInspected: [97], diagramPages: 134,
      activityMentions: 283, questionMarks: 451, chars: 157292,
      issues: ['دو صفحه بدون لایهٔ متن (جلد و صفحهٔ پایانی)؛ فقط تصویری‌اند.', 'استخراج فرمول‌های ریاضی درون‌خطی از PDF با کسری و توان کامل نیست و برای نوشتن فرمول‌ها از بازنویسی KaTeX استفاده شده است.']
    }
  },
  {
    id: 'C805', code: 'C805', title: 'ریاضی پایهٔ هشتم — دورهٔ اوّل متوسطه', shortTitle: 'ریاضی هشتم', grade: 8, kind: 'main',
    fileName: 'C805.pdf', sourceUrl: `${CHAP_URL}/558/C805.pdf`, publisher: 'سازمان پژوهش و برنامه‌ریزی آموزشی', pdfPages: 160, offset: 8,
    chapters: [
      { no: 1, title: 'عددهای صحیح و گویا', lessons: [
        { title: 'یادآوری عددهای صحیح', printedPage: 2 }, { title: 'معرفی عددهای گویا', printedPage: 6 },
        { title: 'جمع و تفریق عددهای گویا', printedPage: 10 }, { title: 'ضرب و تقسیم عددهای گویا', printedPage: 14 }, { title: 'مرور فصل ۱', printedPage: 18 } ] },
      { no: 2, title: 'عددهای اول', lessons: [
        { title: 'یادآوری عددهای اول', printedPage: 20 }, { title: 'تعیین عددهای اول', printedPage: 24 }, { title: 'مرور فصل ۲', printedPage: 28 } ] },
      { no: 3, title: 'چندضلعی‌ها', lessons: [
        { title: 'چندضلعی‌ها و تقارن', printedPage: 30 }, { title: 'توازی و تعامد', printedPage: 34 },
        { title: 'چهارضلعی‌ها', printedPage: 38 }, { title: 'زاویه‌های داخلی', printedPage: 42 },
        { title: 'زاویه‌های خارجی', printedPage: 46 }, { title: 'مرور فصل ۳', printedPage: 50 } ] },
      { no: 4, title: 'جبر و معادله', lessons: [
        { title: 'ساده کردن عبارت‌های جبری', printedPage: 52 }, { title: 'پیدا کردن مقدار یک عبارت جبری', printedPage: 56 },
        { title: 'تجزیه عبارت‌های جبری', printedPage: 60 }, { title: 'معادله', printedPage: 64 }, { title: 'مرور فصل ۴', printedPage: 68 } ] },
      { no: 5, title: 'بردار و مختصات', lessons: [
        { title: 'جمع بردارها', printedPage: 70 }, { title: 'ضرب عدد در بردار', printedPage: 74 },
        { title: 'بردارهای واحد مختصات', printedPage: 78 }, { title: 'مرور فصل ۵', printedPage: 82 } ] },
      { no: 6, title: 'مثلث', lessons: [
        { title: 'رابطهٔ فیثاغورس', printedPage: 84 }, { title: 'شکل‌های هم‌نهشت', printedPage: 88 },
        { title: 'مثلث‌های هم‌نهشت', printedPage: 92 }, { title: 'هم‌نهشتی مثلث‌های قائم‌الزاویه', printedPage: 96 }, { title: 'مرور فصل ۶', printedPage: 100 } ] },
      { no: 7, title: 'توان و جذر', lessons: [
        { title: 'توان', printedPage: 102 }, { title: 'تقسیم اعداد توان‌دار', printedPage: 106 },
        { title: 'جذر تقریبی', printedPage: 110 }, { title: 'نمایش اعداد رادیکالی روی محور اعداد', printedPage: 114 },
        { title: 'خواص ضرب و تقسیم رادیکال‌ها', printedPage: 115 }, { title: 'مرور فصل ۷', printedPage: 118 } ] },
      { no: 8, title: 'آمار و احتمال', lessons: [
        { title: 'دسته‌بندی داده‌ها', printedPage: 120 }, { title: 'میانگین داده‌ها', printedPage: 124 },
        { title: 'احتمال یا اندازه‌گیری شانس', printedPage: 128 }, { title: 'بررسی حالت‌های ممکن', printedPage: 132 }, { title: 'مرور فصل ۸', printedPage: 136 } ] },
      { no: 9, title: 'دایره', lessons: [
        { title: 'خط و دایره', printedPage: 138 }, { title: 'زاویه‌های مرکزی', printedPage: 142 },
        { title: 'زاویه‌های محاطی', printedPage: 146 }, { title: 'مرور فصل ۹', printedPage: 150 } ] }
    ],
    processing: {
      textPages: 160, noTextPages: [], visuallyInspected: [85], diagramPages: 160,
      activityMentions: 96, questionMarks: 418, chars: 155936,
      issues: ['همهٔ صفحه‌ها لایهٔ متن دارند؛ ترتیب نمایش برخی عبارت‌های ریاضی در متن استخراجی جابه‌جا است و فرمول‌ها بازنویسی شده‌اند.']
    }
  },
  {
    id: 'C905', code: 'C905', title: 'ریاضی پایهٔ نهم — دورهٔ اوّل متوسطه', shortTitle: 'ریاضی نهم', grade: 9, kind: 'main',
    fileName: 'C905.pdf', sourceUrl: `${CHAP_URL}/556/C905.pdf`, publisher: 'سازمان پژوهش و برنامه‌ریزی آموزشی', pdfPages: 152, offset: 8,
    chapters: [
      { no: 1, title: 'مجموعه‌ها', lessons: [
        { title: 'معرفی مجموعه', printedPage: 2 }, { title: 'مجموعه‌های برابر و نمایش مجموعه‌ها', printedPage: 6 },
        { title: 'اجتماع، اشتراک و تفاضل مجموعه‌ها', printedPage: 11 }, { title: 'مجموعه‌ها و احتمال', printedPage: 15 } ] },
      { no: 2, title: 'عددهای حقیقی', lessons: [
        { title: 'عددهای گویا', printedPage: 19 }, { title: 'عددهای حقیقی', printedPage: 23 },
        { title: 'قدر مطلق و محاسبهٔ تقریبی', printedPage: 28 } ] },
      { no: 3, title: 'استدلال و اثبات در هندسه', lessons: [
        { title: 'استدلال', printedPage: 33 }, { title: 'آشنایی با اثبات در هندسه', printedPage: 37 },
        { title: 'هم‌نهشتی مثلث‌ها', printedPage: 44 }, { title: 'حل مسئله در هندسه', printedPage: 49 }, { title: 'شکل‌های متشابه', printedPage: 53 } ] },
      { no: 4, title: 'توان و ریشه', lessons: [
        { title: 'توان صحیح', printedPage: 60 }, { title: 'نماد علمی', printedPage: 65 },
        { title: 'ریشه‌گیری', printedPage: 68 }, { title: 'جمع و تفریق رادیکال‌ها', printedPage: 73 } ] },
      { no: 5, title: 'عبارت‌های جبری', lessons: [
        { title: 'عبارت‌های جبری و مفهوم اتحاد', printedPage: 79 }, { title: 'چند اتحاد دیگر، تجزیه و کاربردها', printedPage: 86 },
        { title: 'نابرابری‌ها و نامعادله‌ها', printedPage: 90 } ] },
      { no: 6, title: 'خط و معادله‌های خطی', lessons: [
        { title: 'معادلهٔ خط', printedPage: 96 }, { title: 'شیب خط و عرض از مبدأ', printedPage: 102 },
        { title: 'دستگاه معادله‌های خطی', printedPage: 108 } ] },
      { no: 7, title: 'عبارت‌های گویا', lessons: [
        { title: 'معرفی و ساده کردن عبارت‌های گویا', printedPage: 114 }, { title: 'محاسبات عبارت‌های گویا', printedPage: 119 },
        { title: 'تقسیم چندجمله‌ای‌ها', printedPage: 126 } ] },
      { no: 8, title: 'حجم و مساحت', lessons: [
        { title: 'حجم و مساحت کره', printedPage: 131 }, { title: 'حجم هرم و مخروط', printedPage: 135 }, { title: 'سطح و حجم', printedPage: 140 } ] }
    ],
    processing: {
      textPages: 152, noTextPages: [], visuallyInspected: [61, 119], diagramPages: 151,
      activityMentions: 229, questionMarks: 298, chars: 209077,
      issues: ['همهٔ صفحه‌ها لایهٔ متن دارند؛ متن برخی فرمول‌های کسری و رادیکالی در استخراج جابه‌جا یا ناقص است و فرمول‌ها بازنویسی شده‌اند.']
    }
  },
  {
    id: 'C723', code: 'C723', title: 'ریاضیات تکمیلی ویژهٔ مدارس استعدادهای درخشان — پایهٔ هفتم', shortTitle: 'تکمیلی هفتم', grade: 7, kind: 'enrichment',
    fileName: 'C723.pdf', sourceUrl: `${CHAP_URL}/555/C723.pdf`, publisher: 'سازمان پژوهش و برنامه‌ریزی آموزشی', pdfPages: 160, offset: 10,
    chapters: [
      { no: 0, title: 'سرآغاز', lessons: [ { title: 'ترتیب چهار عمل اصلی', printedPage: 2 }, { title: 'کارگاه بازی — مثلث هم‌رنگ', printedPage: 5 } ] },
      { no: 1, title: 'راهبردهای حل مسئله', lessons: [ { title: 'گفت‌وگو', printedPage: 8 }, { title: 'مسئله‌ها', printedPage: 12 } ] },
      { no: 2, title: 'عددهای صحیح', lessons: [
        { title: 'معرفی عددهای علامت‌دار', printedPage: 24 }, { title: 'جمع و تفریق اعداد صحیح', printedPage: 26 },
        { title: 'ضرب و تقسیم اعداد صحیح', printedPage: 32 }, { title: 'گفت‌وگو', printedPage: 34 } ] },
      { no: 3, title: 'جبر و معادله', lessons: [
        { title: 'الگوهای عددی', printedPage: 38 }, { title: 'عبارت جبری', printedPage: 41 }, { title: 'مقدار عددی عبارت جبری', printedPage: 44 }, { title: 'معادله', printedPage: 45 } ] },
      { no: 4, title: 'هندسه و استدلال', lessons: [
        { title: 'روابط بین پاره‌خط‌ها', printedPage: 52 }, { title: 'روابط بین زاویه‌ها', printedPage: 53 }, { title: 'تبدیل‌های هندسی و هم‌نهشت', printedPage: 58 } ] },
      { no: 5, title: 'شمارنده‌ها و اعداد اول', lessons: [
        { title: 'عدد اول', printedPage: 64 }, { title: 'شمارنده', printedPage: 67 }, { title: 'شمارندهٔ اول', printedPage: 71 },
        { title: 'بزرگ‌ترین شمارندهٔ مشترک', printedPage: 73 }, { title: 'کوچک‌ترین مضرب مشترک', printedPage: 75 }, { title: 'تمرین‌های تکمیلی', printedPage: 82 } ] },
      { no: 6, title: 'سطح و حجم', lessons: [
        { title: 'مکعب', printedPage: 88 }, { title: 'چهاروجهی منتظم', printedPage: 88 }, { title: 'شهود فضایی', printedPage: 94 },
        { title: 'محاسبهٔ حجم‌های منشوری', printedPage: 95 }, { title: 'مساحت جانبی و کل', printedPage: 98 }, { title: 'حجم و سطح', printedPage: 99 } ] },
      { no: 7, title: 'توان و جذر', lessons: [
        { title: 'تعریف توان', printedPage: 106 }, { title: 'محاسبهٔ عبارت توان‌دار', printedPage: 108 },
        { title: 'ساده کردن عبارت‌های توان‌دار', printedPage: 109 }, { title: 'جذر و ریشه', printedPage: 114 } ] },
      { no: 8, title: 'بردار و مختصات', lessons: [
        { title: 'کارگاه بازی — نبرد دریایی', printedPage: 118 }, { title: 'مختصات و تبدیل‌های هندسی', printedPage: 126 } ] },
      { no: 9, title: 'آمار و احتمال', lessons: [
        { title: 'نمودارها و تفسیر نتیجه‌ها', printedPage: 130 }, { title: 'احتمال یا اندازه‌گیری شانس', printedPage: 134 }, { title: 'احتمال و تجربه', printedPage: 138 } ] }
    ],
    processing: {
      textPages: 147, noTextPages: [4, 6, 11, 17, 33, 47, 61, 73, 97, 115, 127, 139, 160], visuallyInspected: [34], diagramPages: 152,
      activityMentions: 70, questionMarks: 428, chars: 119494,
      issues: ['متن استخراجی این کتاب با قلم‌های نمایشی (XeTeX) است؛ فاصله‌ها و نیم‌فاصله‌ها گم می‌شوند و برخی ارقام صفحه‌ها در فهرست جابه‌جا استخراج می‌شوند.', '۱۳ صفحه بدون لایهٔ متن‌اند (جلد، صفحه‌های خالی و صفحه‌های آغاز فصل).']
    }
  },
  {
    id: 'C823', code: 'C823', title: 'ریاضیات تکمیلی ویژهٔ مدارس استعدادهای درخشان — پایهٔ هشتم', shortTitle: 'تکمیلی هشتم', grade: 8, kind: 'enrichment',
    fileName: 'C823.pdf', sourceUrl: `${CHAP_URL}/558/C823.pdf`, publisher: 'سازمان پژوهش و برنامه‌ریزی آموزشی', pdfPages: 160, offset: 10,
    chapters: [
      { no: 1, title: 'عددهای صحیح و گویا', lessons: [ { title: 'یادآوری عددهای صحیح', printedPage: 4 }, { title: 'عددهای گویا', printedPage: 11 }, { title: 'دو مسئلهٔ واقعاً کاربردی', printedPage: 17 } ] },
      { no: 2, title: 'عددهای اول', lessons: [ { title: 'یادآوری عددهای اول', printedPage: 24 }, { title: 'تعیین عددهای اول', printedPage: 26 }, { title: 'ماشین کانوِی', printedPage: 29 } ] },
      { no: 3, title: 'چندضلعی‌ها', lessons: [ { title: 'چندضلعی‌ها و تقارن', printedPage: 35 }, { title: 'توازی و تعامد', printedPage: 37 }, { title: 'چهارضلعی‌ها', printedPage: 41 }, { title: 'زاویه‌های داخلی و خارجی', printedPage: 42 } ] },
      { no: 4, title: 'جبر و معادله', lessons: [ { title: 'ساده کردن عبارت‌های جبری', printedPage: 56 }, { title: 'پیدا کردن مقدار عبارت جبری', printedPage: 60 }, { title: 'تجزیه عبارت‌های جبری', printedPage: 65 }, { title: 'معادله', printedPage: 69 } ] },
      { no: 5, title: 'بردار و مختصات', lessons: [ { title: 'کارگاه بازی', printedPage: 78 }, { title: 'کاربردهایی از بردارها', printedPage: 82 }, { title: 'ریاضیات تخم‌مرغ', printedPage: 80 } ] },
      { no: 6, title: 'مثلث', lessons: [ { title: 'رابطهٔ فیثاغورس', printedPage: 90 }, { title: 'هم‌نهشت', printedPage: 95 }, { title: 'مثلث‌های هم‌نهشت', printedPage: 96 }, { title: 'هم‌نهشتی مثلث‌های قائم‌الزاویه', printedPage: 102 } ] },
      { no: 7, title: 'توان و جذر', lessons: [ { title: 'توان', printedPage: 111 }, { title: 'اعداد رادیکالی', printedPage: 112 } ] },
      { no: 8, title: 'آمار و احتمال', lessons: [ { title: 'دسته‌بندی داده‌ها و میانگین', printedPage: 118 }, { title: 'احتمال یا اندازه‌گیری شانس', printedPage: 126 }, { title: 'بررسی حالت‌های ممکن', printedPage: 129 } ] },
      { no: 9, title: 'دایره', lessons: [ { title: 'خط و دایره', printedPage: 136 }, { title: 'زاویهٔ مرکزی و زاویهٔ محاطی', printedPage: 138 }, { title: 'کاربردهایی از دایره', printedPage: 143 } ] }
    ],
    processing: {
      textPages: 147, noTextPages: [4, 6, 10, 11, 31, 41, 65, 87, 99, 119, 125, 145, 160], visuallyInspected: [90], diagramPages: 151,
      activityMentions: 60, questionMarks: 2033, chars: 133757,
      issues: ['متن استخراجی با XeTeX تولید شده؛ فاصله‌ها گم می‌شوند و ارقام برخی صفحه‌ها در فهرست جابه‌جا است.', '۱۳ صفحه بدون لایهٔ متن‌اند.']
    }
  },
  {
    id: 'C923', code: 'C923', title: 'ریاضیات تکمیلی ویژهٔ مدارس استعدادهای درخشان — پایهٔ نهم', shortTitle: 'تکمیلی نهم', grade: 9, kind: 'enrichment',
    fileName: 'C923.pdf', sourceUrl: `${CHAP_URL}/556/C923.pdf`, publisher: 'سازمان پژوهش و برنامه‌ریزی آموزشی', pdfPages: 160, offset: 10,
    chapters: [
      { no: 1, title: 'مجموعه‌ها', lessons: [ { title: 'معرفی مجموعه', printedPage: 4 }, { title: 'مجموعه‌های برابر و زیرمجموعه', printedPage: 5 }, { title: 'نمایش مجموعه‌ها با نمادهای ریاضی', printedPage: 12 }, { title: 'اجتماع، اشتراک و تفاضل مجموعه‌ها', printedPage: 14 }, { title: 'مجموعه و احتمال', printedPage: 28 } ] },
      { no: 2, title: 'عددهای حقیقی', lessons: [ { title: 'عددهای گویا', printedPage: 36 }, { title: 'اعداد حقیقی', printedPage: 43 }, { title: 'قدر مطلق و محاسبهٔ تقریبی', printedPage: 41 } ] },
      { no: 3, title: 'استدلال و اثبات در هندسه', lessons: [ { title: 'گفت‌وگو', printedPage: 34 }, { title: 'آشنایی با اثبات در هندسه', printedPage: 49 }, { title: 'هم‌نهشتی مثلث‌ها', printedPage: 52 }, { title: 'حل مسئله در هندسه', printedPage: 53 }, { title: 'شکل‌های متشابه', printedPage: 57 } ] },
      { no: 4, title: 'توان و ریشه', lessons: [ { title: 'توان صحیح', printedPage: 70 }, { title: 'نماد علمی', printedPage: 72 }, { title: 'ریشه‌گیری', printedPage: 72 }, { title: 'جمع و تفریق رادیکال‌ها', printedPage: 77 } ] },
      { no: 5, title: 'عبارت‌های جبری', lessons: [ { title: 'چندجمله‌ای‌ها', printedPage: 81 }, { title: 'اتحاد و تجزیه', printedPage: 90 }, { title: 'نامعادله', printedPage: 102 } ] },
      { no: 6, title: 'خط و معادله‌های خطی', lessons: [ { title: 'شیب و معادلهٔ خط', printedPage: 108 }, { title: 'دستگاه معادله‌های خطی', printedPage: 114 } ] },
      { no: 7, title: 'عبارت‌های گویا', lessons: [ { title: 'ساده کردن عبارت‌های گویا', printedPage: 122 }, { title: 'تقسیم چندجمله‌ای‌ها', printedPage: 124 } ] },
      { no: 8, title: 'حجم و مساحت', lessons: [ { title: 'حجم و سطح کره', printedPage: 128 }, { title: 'چندوجه', printedPage: 134 }, { title: 'حجم هرم و مخروط', printedPage: 141 }, { title: 'سطح و حجم', printedPage: 142 } ] }
    ],
    processing: {
      textPages: 156, noTextPages: [4, 6, 8, 12], visuallyInspected: [69, 124], diagramPages: 139,
      activityMentions: 101, questionMarks: 483, chars: 133026,
      issues: ['متن استخراجی با XeTeX تولید شده؛ فاصله‌ها و برخی ارقام صفحه‌ها در فهرست جابه‌جا استخراج می‌شوند.', '۴ صفحه بدون لایهٔ متن‌اند.']
    }
  }
];

export const BOOKS_BY_ID: Record<string, TBBookMeta> = Object.fromEntries(TEXTBOOKS.map((b) => [b.id, b]));
