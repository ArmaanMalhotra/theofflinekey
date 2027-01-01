import { readFileSync, readdirSync } from "node:fs";
import { parseSync } from "vite";

// oxlint-disable-next-line -- the syntax tree has no useful type here
type Node = any;

/** React's rule for text in JSX: line breaks and the spaces around them vanish. */
const clean = (text: string) => {
  const lines = text.split(/\r?\n/);
  return lines.map((l, i) => (i ? l.trimStart() : l)).map((l, i) => (i < lines.length - 1 ? l.trimEnd() : l)).filter(Boolean).join(" ");
};
/** Attributes people read or hear. */
const spokenAttributes = new Set(["aria-label", "title", "placeholder", "hint", "label", "note", "alt", "text", "line"]);

/** Every sentence in a folder's code and pages, and anything that would never be translated. */
export function messages(folder: string) {
  const found = new Set<string>();
  const problems: string[] = [];
  const files = readdirSync(folder, { recursive: true, encoding: "utf8" }).filter((f) => /\.(tsx?|js|html)$/.test(f) && !/words[/.]|^sw\.js$/.test(f));
  for (const file of files) {
    const source = readFileSync(`${folder}/${file}`, "utf8");
    const problem = (node: Node, what: string) => problems.push(`${file}:${source.slice(0, node.start).split("\n").length} ${what}`);
    if (file.endsWith(".html")) {
      for (const [, attributes, text] of source.matchAll(/<([^<>!]+)>([^<>]*\p{L}[^<>]*)</gu)) {
        if (/ data-t\b/.test(attributes!)) found.add(text!);
        else problems.push(`${file} isn't marked data-t: ${text!.trim()}`);
      }
      for (const [, text] of source.matchAll(/placeholder="([^"]+)" data-t-placeholder/g)) found.add(text!);
      continue;
    }
    const visit = (node: Node, inFunction: boolean): void => {
      if (!node || typeof node !== "object") return;
      if (Array.isArray(node)) return node.forEach((n) => visit(n, inFunction));
      if (node.type === "TaggedTemplateExpression" && /^tx?$/.test(node.tag.name)) {
        if (!inFunction) problem(node, "is worked out before the language is known. Put it in a function.");
        const { quasis, expressions } = node.quasi;
        found.add(quasis.map((q: Node, i: number) => {
          const value = expressions[i - 1];
          if (!i) return q.value.cooked;
          if (value.type !== "JSXElement") return `{${i - 1}}${q.value.cooked}`;
          if (!value.children.every((c: Node) => c.type === "JSXText")) problem(value, "has changing words in a tx`…` element. Wrap the element in [ ].");
          return `<${i - 1}>${value.children.map((c: Node) => clean(c.value)).join("")}</${i - 1}>${q.value.cooked}`;
        }).join("").trim());
        return expressions.forEach((e: Node) => (e.type === "JSXElement" ? visit(e.openingElement, inFunction) : visit(e, inFunction)));
      }
      if (node.type === "CallExpression" && node.callee.name === "plural") found.add(node.arguments[1].value);
      if (node.type === "JSXText" && /\p{L}/u.test(node.value)) problem(node, `isn't in t\`…\`: ${node.value.trim()}`);
      if (node.type === "JSXAttribute" && spokenAttributes.has(node.name.name) && node.value?.type === "Literal" && /\p{Ll}/u.test(node.value.value)) {
        problem(node, `isn't in t\`…\`: ${node.value.value}`);
      }
      if (node.type === "CallExpression" && source.slice(node.start, node.end).startsWith("console.")) return;
      if (node.type === "NewExpression" && node.callee.name === "Error") return;
      const words = node.type === "Literal" ? node.value : node.type === "TemplateLiteral" ? node.quasis[0].value.cooked : "";
      if (typeof words === "string" && /^[A-Z][a-z']* [a-z]/.test(words)) problem(node, `isn't in t\`…\`: ${words}`);
      const inner = inFunction || /Function/.test(node.type);
      for (const key in node) if (key !== "type") visit(node[key], inner);
    };
    visit(parseSync(file, source).program, false);
  }
  return { found: [...found].sort(), problems };
}
