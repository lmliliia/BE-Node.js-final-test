import env from '../config/env';

// Список легко розширюється через EXTRA_BAD_WORDS у .env (початки слів, через кому).
const CYR_STEMS = [
    'хуй', 'хуя', 'хує', 'хуї', 'пізд', 'пизд', 'єбан', 'ебан', 'єбат', 'ебат', 'їбат', 'єбл', 'бляд', 'блят',
    'мудак', 'гандон', 'залуп', 'сука', 'суки', 'сучк', 'підор', 'пидор', 'шлюх', 'курв', 'підар', 'пидар',
    ...env.extraBadWords.map((w) => w.toLowerCase()),
];
const LAT_WORDS = ['fuck', 'shit', 'bitch', 'asshole', 'cunt', 'dick', 'bastard', 'whore'];

const cyr = "[а-яіїєґё'’]";
// Слово має починатися з "поганого" кореня (lookbehind) і може мати будь-яке закінчення
const CYR_RE = new RegExp(`(?<!${cyr})(?:${CYR_STEMS.join('|')})${cyr}*`, 'giu');
const LAT_RE = new RegExp(`\\b(?:${LAT_WORDS.join('|')})[a-z]*`, 'gi');

// Захист від підміни кирилиці латиницею (x -> х, p -> р ...)
const HOMOGLYPHS: Record<string, string> = {
    a: 'а', c: 'с', e: 'е', o: 'о', p: 'р', x: 'х', y: 'у', k: 'к', m: 'м', h: 'н', b: 'в', t: 'т', i: 'і',
};
const deHomoglyph = (s: string): string => s.replace(/[acepoxykmhbti]/g, (ch) => HOMOGLYPHS[ch]);

/** Повертає знайдені нецензурні слова (унікальні). Порожній масив означає, що текст чистий. */
export function check(text = ''): string[] {
    const lower = String(text).toLowerCase();
    const found = new Set<string>();
    (lower.match(CYR_RE) || []).forEach((w) => found.add(w));
    (lower.match(LAT_RE) || []).forEach((w) => found.add(w));
    (deHomoglyph(lower).match(CYR_RE) || []).forEach((w) => found.add(w));
    return [...found];
}
