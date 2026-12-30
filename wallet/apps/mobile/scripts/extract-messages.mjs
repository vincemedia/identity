// Run from the mobile workspace. Extract only source text, never runtime data.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const catalog = new Map();
const errors = [];
const props = /^(title|body|label|detail|accessibilityLabel|accessibilityHint|footer|placeholder|message|subtitle|caption)$/;
function collect(source, location) {
  if (!catalog.has(source)) catalog.set(source, new Set());
  catalog.get(source).add(location);
}
for (const name of fs.readdirSync('src', { recursive: true }).sort()) {
  if (!/\.tsx?$/.test(name) || /\.test(ing)?\.tsx?$/.test(name) || name === path.join('i18n', 'format.ts')) continue;
  const file = path.join('src', name);
  const tree = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  function visit(node) {
    const location = () => file + ':' + (tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1);
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const call = node.expression.text;
      if (call === 'msg' || call === 'quantity') {
        const keys = call === 'msg' ? [node.arguments[0]] : [node.arguments[1], node.arguments[2]];
        for (const key of keys) {
          if (!key || !ts.isStringLiteralLike(key)) errors.push(location() + ' needs a static message');
          else {
            collect(key.text, file);
            const placeholders = [...key.text.matchAll(/\{(\w+)\}/g)].map(m => m[1]);
            const obj = node.arguments[1];
            const names = call === 'quantity' ? ['count'] : obj && ts.isObjectLiteralExpression(obj)
              ? obj.properties.map(p => p.name?.getText(tree)) : [];
            if (placeholders.some(k => !names.includes(k)) || names.some(k => !placeholders.includes(k))) {
              errors.push(location() + ' mismatched placeholders');
            }
          }
        }
      }
    }
    if (ts.isJsxText(node) && /[a-z]/i.test(node.text)) errors.push(location() + ' untranslated JSX text');
    if (ts.isJsxAttribute(node) && props.test(node.name.getText(tree)) && node.initializer && ts.isStringLiteral(node.initializer)
        && /[a-z]/i.test(node.initializer.text) && !['https://certifier.example.com', 'L898902C3'].includes(node.initializer.text)) {
      errors.push(location() + ' untranslated ' + node.name.getText(tree));
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
}
const native = 'src/i18n/native.en.json';
for (const text of Object.values(JSON.parse(fs.readFileSync(native, 'utf8')))) collect(text, native);
if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else {
  const output = process.argv[2];
  if (output) fs.writeFileSync(output, JSON.stringify(Object.fromEntries([...catalog].sort().map(([key, files]) => [key, [...files]])), null, 2) + '\n');
  console.log(catalog.size + ' English messages checked.');
}
