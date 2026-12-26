import test from 'node:test';
import assert from 'node:assert';
import * as profanity from '../src/utils/profanity';
import { convert } from '../src/utils/money';
import * as pg from '../src/utils/pagination';

test('profanity: clean text passes', () => {
    assert.deepStrictEqual(profanity.check('Продається BMW X5, ідеальний стан. Shiny, classic'), []);
});

test('profanity: detects cyrillic, latin and homoglyph', () => {
    assert.ok(profanity.check('це повна пізда').length > 0);
    assert.ok(profanity.check('what a fucking car').length > 0);
    assert.ok(profanity.check('xуй').length > 0); // латинська x
});

test('profanity: prefixes and compound words', () => {
    for (const word of ['нахуй', 'заєбись', 'распиздяй', 'бля', 'motherfucker', 'bullshit']) {
        assert.ok(profanity.check(word).length > 0, word);
    }
    assert.deepStrictEqual(profanity.check('страхування, рубля, хуліган, Dickens'), []);
});

test('money: conversion through UAH with sale rate', () => {
    const rate = { usd: { sale: 40 }, eur: { sale: 50 } };
    assert.deepStrictEqual(convert(100, 'USD', rate), { UAH: 4000, USD: 100, EUR: 80 });
    assert.deepStrictEqual(convert(5000, 'UAH', rate), { UAH: 5000, USD: 125, EUR: 100 });
});

test('pagination: defaults and limits', () => {
    assert.deepStrictEqual(pg.parse({}), { page: 1, limit: 10, skip: 0 });
    assert.strictEqual(pg.parse({ page: 3, limit: 1000 }).limit, 50);
    assert.deepStrictEqual(pg.meta(25, { page: 1, limit: 10 }).totalPages, 3);
});
