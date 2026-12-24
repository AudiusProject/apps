import re, sys
path, variant, push, mode = sys.argv[1:5]
s = open(path, encoding='utf-8').read()
s, n = re.subn(r"(g\.__E2E_PUSH\([^;\n]*\bcmd\b[^;\n]*\);)",
  r"\1 if (cmd.indexOf('json:') === 0) { JSON.parse(cmd.slice(5)).forEach(function (a) { store.dispatch(a); }); return; }", s, count=1)
print('command patch', n)
if variant == 'fix' and "box-none',\n" not in s[max(0, s.find('styles.bar, hideStyle') - 200):s.find('styles.bar, hideStyle')]:
    s, m = re.subn(r"style: \[styles(\d*)\.bar, hideStyle\]", r"pointerEvents: 'box-none', style: [styles\1.bar, hideStyle]", s, count=1)
    print('play bar patch', m)
s, n = re.subn(r'exports\.queryClient = new ', 'exports.queryClient = globalThis.__QC = new ', s)
s, a = re.subn(r"exports\.checkNotifications = [^;]+;", "exports.checkNotifications = function () { return Promise.resolve({ status: '" + push + "', settings: {} }); };", s)
s, b = re.subn(r"this\.fetchDeviceToken\(\)", 'Promise.resolve("e2etoken")', s)
print('push patches', a, b, [s[m.start()-80:m.end()+80] for m in re.finditer('checkNotifications', s)][:6])
print('query client patch', n)
s, n = re.subn(r'"path=" \+', 'globalThis.__EX(store) + " path=" +', s, count=1)
if not n: s, n = re.subn(r"`path=\$\{", '`${globalThis.__EX(store)} path=${', s, count=1)
print('state patch', n)
s, n = re.subn(r"(lag = Math\.max\(lag \* 0\.8, t - last - 100\);)", r"\1 if (t - last > 600) globalThis.__E2E_PUSH('JS-STALL ' + (t - last));", s)
print('stall patch', n)
s = '''globalThis.__EX = function (store) { try {
  var st = store.getState();
  var q = globalThis.__QC ? globalThis.__QC.getQueryCache().getAll().filter(function (x) { return /account|wallet/i.test(String(x.queryKey[0])); }).map(function (x) {
    var d = x.state.data; var v = d == null ? d : (typeof d === 'object' ? (d.currentUser || (d.user && d.user.user_id) || d.user_id || 'obj') : d);
    return x.queryKey.map(String).join('/').slice(0, 40) + '=' + v + ':' + x.state.status[0] + x.state.fetchStatus[0] + x.getObserversCount(); }).join(' ') : 'noqc';
  var o = st.signOn || {};
  return 'q{' + q + '} signOn{' + [o.status, o.startedSignUpProcess, o.finishedSignUpProcess].join(',') + '} setup=' + (st.backend && st.backend.isSetup);
} catch (e) { return 'ex ' + e; } };
''' + s
s, a = re.subn(r"animatedProps: (drawerContentAnimatedProps|contentAnimatedProps),", r"onLayout: globalThis.__LO('\1'), animatedProps: \1,", s)
s, b = re.subn(r"((?:const|var|let) isOpen = drawerType === 'permanent' \? true : open;)", r"\1 globalThis.__DP(drawerType, drawerWidth, open, layout);", s)
print('layout patch', a, b)
s, a = re.subn(r"(function dispatchEvent\(target, topLevelType, nativeEvent\) \{)", r"\1 if (topLevelType === 'topTouchStart' && globalThis.__E2E_PUSH) globalThis.__E2E_PUSH('TOUCH ' + Math.round(nativeEvent.pageX) + ',' + Math.round(nativeEvent.pageY));", s)
print('touch patch', a)
s = '''globalThis.__LO = function (n) { return function (e) { var l = e.nativeEvent.layout; globalThis.__E2E_PUSH && globalThis.__E2E_PUSH('LAYOUT ' + n + ' ' + [l.x, l.y, l.width, l.height].map(Math.round).join(',')); }; };
var __dp = '';
globalThis.__DP = function (t, w, o, l) { var k = [t, Math.round(w), o, Math.round(l.width) + 'x' + Math.round(l.height)].join(' '); if (k !== __dp && globalThis.__E2E_PUSH) { __dp = k; globalThis.__E2E_PUSH('NAV ' + k); } };
var __si; Object.defineProperty(globalThis, '__E2E_SIGNED_IN', { set: function (v) { __si = v; }, get: function () {
  if (__si !== undefined) return __si;
  try { return !!globalThis.nativeModuleProxy.SettingsManager.getConstants().settings.e2eSignedIn; } catch (e) { globalThis.__E2E_PUSH && globalThis.__E2E_PUSH('settings ' + e); return false; }
} });
''' + s
if mode == 'pin':
    s, a = re.subn(r"isWideLandscape = hasAccount && [^;]+;", "isWideLandscape = hasAccount;", s)
    s, b = re.subn(r"LEFT_NAV_PINNED_WIDTH = (exports\.LEFT_NAV_PINNED_WIDTH = )?280", "LEFT_NAV_PINNED_WIDTH = exports.LEFT_NAV_PINNED_WIDTH = 140", s)
    s, c = re.subn(r"exports\.LEFT_NAV_PINNED_WIDTH = 280", "exports.LEFT_NAV_PINNED_WIDTH = 140", s)
    print('pin patch', a, b, c)
i = s.find('.bar, hideStyle')
print(s[max(0, i - 200):i + 60])
open(path, 'w', encoding='utf-8').write(s)
