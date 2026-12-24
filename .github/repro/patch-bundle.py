import re, sys
path, variant = sys.argv[1:3]
s = open(path, encoding='utf-8').read()
s, n = re.subn(r"(g\.__E2E_PUSH\([^;\n]*\bcmd\b[^;\n]*\);)",
  r"\1 if (cmd.indexOf('json:') === 0) { JSON.parse(cmd.slice(5)).forEach(function (a) { store.dispatch(a); }); return; }", s, count=1)
print('command patch', n)
if variant == 'fix' and "box-none',\n" not in s[max(0, s.find('styles.bar, hideStyle') - 200):s.find('styles.bar, hideStyle')]:
    s, m = re.subn(r"style: \[styles(\d*)\.bar, hideStyle\]", r"pointerEvents: 'box-none', style: [styles\1.bar, hideStyle]", s, count=1)
    print('play bar patch', m)
i = s.find('.bar, hideStyle')
print(s[max(0, i - 200):i + 60])
open(path, 'w', encoding='utf-8').write(s)
