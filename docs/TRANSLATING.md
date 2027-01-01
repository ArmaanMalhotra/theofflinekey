# Translating the web app and extension

Both are written in English. Spanish and Brazilian Portuguese were translated by a machine, and no fluent speaker has
checked them yet. Corrections are very welcome, even for a single word.

## Correct a word

[Tell us what reads wrong](https://github.com/ArmaanMalhotra/theofflinekey/issues/new?template=03-translation.yml), or change it yourself:

1. Open [`web/src/words/es.ts`](../web/src/words/es.ts) or [`web/src/words/pt.ts`](../web/src/words/pt.ts).
2. Find the English sentence. Its translation comes after the colon. Change only that.
3. Open a pull request.

The browser extension has its own short list: [`extension/words/`](../extension/words/).

| You'll see | What to do |
| --- | --- |
| `{0}`, `{1}` | A number, time or name goes here. Keep each one. You can change their order. |
| `<0>…</0>` | A link or bold words. Translate what's inside and keep the marks. |
| `sesión\|sesiones` | The words for one and for many. |

Buttons are short, so keep their translations short too. When a sentence names a button, use the exact words of that button.

## Add a language

1. Copy `web/src/words/es.ts` to a file named after the [language code](https://en.wikipedia.org/wiki/List_of_ISO_639_language_codes), such as `fr.ts`, and translate it.
2. Do the same in `extension/words/`, and add it to `extension/words.js`.
3. Add it to the three lists at the top of [`web/src/platform/language.ts`](../web/src/platform/language.ts).
4. Add it to the list in `web/e2e/language.spec.ts`.
5. In `web/`, run `npm test && npm run build && npm run e2e`.

The tests name any sentence that's missing, any lost `{0}`, any English left on screen and anything too wide for a small phone.
Counted words have two forms, so a language that needs more, such as Polish or Arabic, needs a small change to `plural` in
`web/src/core/words.ts` first. The layout hasn't been tried right to left.

## Writing new sentences in the code

Put the English where it's used, inside `` t`…` `` or, if it holds a link or bold words, `` tx`…` ``. Write whole sentences,
not pieces joined together, because word order differs between languages. Then add the translation to each file in
`web/src/words/`, and say in the pull request if a machine wrote it. In the extension's HTML, mark text with `data-t`.
