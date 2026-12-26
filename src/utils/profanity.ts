import env from '../config/env';

// Список легко розширюється через EXTRA_BAD_WORDS у .env (початки слів, через кому).
const CYR_STEMS = [
    'хуй', 'хуя', 'хує', 'хуї', 'пізд', 'пизд', 'єбан', 'ебан', 'єбат', 'ебат', 'їбат', 'єбл', 'бляд', 'блят',
    'мудак', 'гандон', 'залуп', 'сука', 'суки', 'сучк', 'підор', 'пидор', 'шлюх', 'курв', 'підар', 'пидар', 'єбис', 'ебис', 'їбал', 'їбан',
    ...env.extraBadWords.map((w) => w.toLowerCase()),
];
const cyr = "[а-яіїєґё'’]";
// Дозволені префікси перед коренем: "на...", "по...", "за..." тощо
const PREFIX = '(?:за|на|по|пере|при|під|від|роз|рас|вы|ви|ни|ні|до|ах|о|у|з|с)?';
// Слово = [префікс] + корінь + будь-яке закінчення; окремо слово "бля"
const CYR_RE = new RegExp(`(?<!${cyr})(?:${PREFIX}(?:${CYR_STEMS.join('|')})${cyr}*|бля(?!${cyr}))`, 'giu');
// fuck/shit шукаємо всередині слова (motherfucker, bullshit), решту лише на початку
const LAT_RE = /[a-z]*(?:fuck|shit)[a-z]*|\b(?:bitch|asshole|cunt|bastard|whore)[a-z]*|\bdick(?:s|head)?\b/gi;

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
