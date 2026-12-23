const ARABIC_SCRIPT_RE = /[\u0600-\u06FF]/;
const TRANSLATION_TITLE_RE =
  /(الترجمة|ترجمة\s|ترجمات|Translation|Traduction|Übersetzung|Oversættelse|Oversaettelse|prijevod|Përkthimi|Bản dịch|MEÂLİ)/i;
const TRANSLATION_CAT_RE = /(الترجمات|ترجمات|ترجمة\s)/;

export interface Cet3FilterCandidate {
  lang?: string | null;
  title: string;
  authorName: string;
  categoryNames: readonly string[];
}

/**
 * Accepts authentic Arabic books even when upstream omits `authors: []`
 * (e.g. `#18219` Bughyah al-Mustarsyidin, 649 pp.), while still strictly
 * rejecting non-Arabic books and Quran translation packs.
 */
export function isValidArabicCet3Book(book: Cet3FilterCandidate): boolean {
  if (book.lang && book.lang.toLowerCase() !== 'ar') return false;
  const cleanTitle = book.title.trim();
  if (cleanTitle.length < 3) return false;
  if (!ARABIC_SCRIPT_RE.test(cleanTitle)) return false;
  if (TRANSLATION_TITLE_RE.test(cleanTitle)) return false;
  if (book.categoryNames.some((c) => TRANSLATION_CAT_RE.test(c) && !c.includes('التفاسير'))) {
    return false;
  }
  return true;
}

const CATEGORY_RULES: readonly { pattern: RegExp; categoryId: string }[] = [
  { pattern: /(علوم القرآن|أصول التفسير)/, categoryId: 'mcat-4' },
  { pattern: /(التجويد|القراءات|تجويد|قراءات)/, categoryId: 'mcat-5' },
  { pattern: /(التفسير|التفاسير|تفسير|معاني القرآن|أحكام القرآن)/, categoryId: 'mcat-3' },
  { pattern: /(شروح الحديث|شرح\s.*صحيح|فتح الباري|المنهاج بشرح)/, categoryId: 'mcat-7' },
  { pattern: /(التخريج|الأطراف|تخريج)/, categoryId: 'mcat-8' },
  { pattern: /(العلل|السؤالات الحديثية)/, categoryId: 'mcat-9' },
  { pattern: /(علوم الحديث|مصطلح الحديث)/, categoryId: 'mcat-10' },
  { pattern: /(الحديث|السنة|صحيح|سنن|مسند|أحاديث)/, categoryId: 'mcat-6' },
  { pattern: /(أصول الفقه)/, categoryId: 'mcat-11' },
  { pattern: /(القواعد الفقهية|علوم الفقه)/, categoryId: 'mcat-12' },
  { pattern: /(الفقه الحنفي)/, categoryId: 'mcat-14' },
  { pattern: /(الفقه المالكي)/, categoryId: 'mcat-15' },
  { pattern: /(الفقه الشافعي|المسترشدين)/, categoryId: 'mcat-16' },
  { pattern: /(الفقه الحنبلي)/, categoryId: 'mcat-17' },
  { pattern: /(الفتاوى|فتاوى)/, categoryId: 'mcat-22' },
  { pattern: /(الفرائض|المواريث|الوصايا)/, categoryId: 'mcat-21' },
  { pattern: /(السياسة الشرعية|القضاء)/, categoryId: 'mcat-20' },
  { pattern: /(الفقه العام|فقه)/, categoryId: 'mcat-18' },
  { pattern: /(الفرق|الردود)/, categoryId: 'mcat-2' },
  { pattern: /(العقيدة|التوحيد|الاعتقاد|الإيمان)/, categoryId: 'mcat-1' },
  { pattern: /(الرقائق|الآداب|الأذكار|التصوف|السلوك|التزكية)/, categoryId: 'mcat-23' },
  { pattern: /(السيرة|سيرة)/, categoryId: 'mcat-24' },
  { pattern: /(التراجم|الطبقات|الرجال)/, categoryId: 'mcat-26' },
  { pattern: /(الأنساب)/, categoryId: 'mcat-27' },
  { pattern: /(البلدان|الرحلات|الجغرافيا)/, categoryId: 'mcat-28' },
  { pattern: /(التاريخ|تاريخ)/, categoryId: 'mcat-25' },
  { pattern: /(النحو|الصرف|الإعراب)/, categoryId: 'mcat-31' },
  { pattern: /(الغريب|المعاجم|معجم|القاموس)/, categoryId: 'mcat-30' },
  { pattern: /(البلاغة)/, categoryId: 'mcat-35' },
  { pattern: /(الشعر|الدواوين|ديوان)/, categoryId: 'mcat-34' },
  { pattern: /(الأدب)/, categoryId: 'mcat-32' },
  { pattern: /(اللغة)/, categoryId: 'mcat-29' },
  { pattern: /(المنطق)/, categoryId: 'mcat-13' },
  { pattern: /(الفهارس|الأدلة)/, categoryId: 'mcat-37' },
  { pattern: /(الطب)/, categoryId: 'mcat-38' },
  { pattern: /(الجوامع|الموسوعات)/, categoryId: 'mcat-36' },
];

export function mapCet3CategoryToLocalId(
  categoryNames: readonly string[],
  titleAr: string,
  fallbackId = 'mcat-39',
): string {
  for (const name of categoryNames) {
    for (const rule of CATEGORY_RULES) {
      if (rule.pattern.test(name)) return rule.categoryId;
    }
  }
  for (const rule of CATEGORY_RULES) {
    if (rule.pattern.test(titleAr)) return rule.categoryId;
  }
  return fallbackId;
}
