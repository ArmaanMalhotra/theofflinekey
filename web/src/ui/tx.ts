import { cloneElement, isValidElement } from "preact";
import type { ComponentChild } from "preact";
import { pieces } from "../core/words";

/**
 * t`…` for a sentence with links or bold words in it: tx`Tap ${<strong>Share</strong>}.`
 * The words inside are translated with the sentence. Wrap an element in [ ] to leave its words alone.
 */
export function tx(parts: TemplateStringsArray, ...values: ComponentChild[]): ComponentChild {
  return pieces(parts, (i) => {
    const value = values[i];
    const inner = isValidElement(value) ? (value.props as { children?: unknown }).children : null;
    return typeof inner === "string" ? inner : null;
  }).map((piece) => {
    if (typeof piece === "string") return piece;
    const value = values[piece.slot];
    return piece.text !== undefined && isValidElement(value) ? cloneElement(value, { key: piece.slot }, piece.text) : value;
  });
}
