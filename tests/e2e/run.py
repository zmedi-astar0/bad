# اختبار طرف-إلى-طرف بمتصفح حقيقي (Playwright). يشغَّل: python3 tests/e2e/run.py
import os, sys, time, re, subprocess, tempfile, json
from playwright.sync_api import sync_playwright

PORT = os.environ.get('E2E_PORT', '3200'); BASE = f'http://127.0.0.1:{PORT}'
SHOTS = os.environ.get('SHOTS', '/tmp/shots')
data = tempfile.mkdtemp()
srv = subprocess.Popen(['node', 'server/index.js'], env={**os.environ, 'PORT': PORT, 'DATA_DIR': data, 'DATA_MODE': 'local'}, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
time.sleep(2)
errors = []; http_failures = []; results = []
def check(name, cond, extra=''):
    results.append((name, bool(cond))); print(('PASS' if cond else 'FAIL'), name, extra, flush=True)

def watch(page, tag):
    page.on('console', lambda m: errors.append(f'[{tag}] {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'[{tag}] PAGEERROR {e}'))
    page.on('response', lambda r: http_failures.append(f'[{tag}] HTTP {r.status} {r.url}') if r.status >= 400 else None)

def dismiss_rules(page):
    understood = page.get_by_role('button', name='فهمت')
    if understood.count():
        understood.click()

def register(page, name):
    page.goto(f'{BASE}/#/register'); page.wait_for_selector('#displayName')
    page.fill('#displayName', name); page.fill('#email', f'{name}@t.com'); page.fill('#password', 'Passw0rdx')
    page.click('button[type=submit]'); page.wait_for_selector('text=أهلًا', timeout=8000)

try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        ca = b.new_context(viewport={'width': 1366, 'height': 820}); cb = b.new_context(viewport={'width': 390, 'height': 800}, has_touch=True, is_mobile=True)
        A = ca.new_page(); B = cb.new_page(); watch(A, 'A'); watch(B, 'B')
        A.goto(BASE); A.wait_for_selector('.brand-word'); A.screenshot(path=f'{SHOTS}/01-landing.png')
        check('landing renders', A.locator('.brand-word span').count() == 10)
        register(A, 'laila'); register(B, 'omar')
        check('both registered', True)
        A.screenshot(path=f'{SHOTS}/02-home.png')
        # إنشاء جلسة
        A.goto(f'{BASE}/#/create'); A.click('[data-d="30"]'); A.click('#go'); A.wait_for_selector('.code-box')
        code = A.inner_text('.code-box').strip(); check('invite code format', re.match(r'^[A-Z0-9]{4}-[A-Z0-9]{4}$', code), code)
        A.screenshot(path=f'{SHOTS}/03-code.png')
        B.goto(f'{BASE}/#/join'); B.fill('#code', 'ZZZZ-ZZZZ'); B.click('button[type=submit]'); B.wait_for_selector('#err:not(:empty)')
        check('wrong code rejected in UI', 'غير صحيح' in B.inner_text('#err'))
        B.fill('#code', code.lower()); B.click('button[type=submit]')
        B.wait_for_selector('.space', timeout=8000); A.wait_for_selector('.space', timeout=8000)
        check('both enter private space', True)
        A.wait_for_timeout(600); A.screenshot(path=f'{SHOTS}/04-space-desktop.png'); B.screenshot(path=f'{SHOTS}/05-space-mobile.png')
        # الشات
        A.fill('#text', 'مرحبا <img src=x onerror=alert(1)> يا عمر'); A.press('#text', 'Enter')
        B.click('#fab'); B.wait_for_selector('.msg:not(.mine) .bubble', timeout=5000)
        check('chat delivered + XSS escaped', B.locator('.msg .bubble img').count() == 0 and 'onerror' in B.inner_text('.msg:not(.mine) .bubble'))
        B.fill('#text', 'أهلا ليلى'); B.click('[data-act=send]'); A.wait_for_selector('.msg:not(.mine) .bubble:has-text("أهلا ليلى")', timeout=5000)
        A.wait_for_timeout(500); check('read receipt shown', A.locator('.msg.mine [data-tick].read').count() >= 1)
        A.click('[data-act=stickers]'); A.click('[data-sticker=st_heart]'); B.wait_for_selector('.bubble.sticker', timeout=4000); check('sticker delivered', True)
        B.screenshot(path=f'{SHOTS}/06-chat-mobile.png')
        B.click('[data-act=close]')
        # الثيمات والأداء
        A.goto(f'{BASE}/#/settings'); A.wait_for_selector('.theme-swatch')
        for t in ['rose', 'ocean', 'emerald', 'pearl', 'galaxy']:
            A.click(f'[data-theme={t}]'); A.wait_for_timeout(350)
            check(f'theme {t}', A.evaluate('document.documentElement.dataset.theme') == t)
        A.screenshot(path=f'{SHOTS}/07-settings-galaxy.png')
        A.click('[data-perf=lite]'); check('perf lite', A.evaluate('document.documentElement.dataset.perf') == 'lite'); A.click('[data-perf=ultra]')
        A.reload(); A.wait_for_selector('.theme-swatch'); check('theme persisted', A.evaluate('document.documentElement.dataset.theme') == 'galaxy')
        # الألعاب
        A.goto(f'{BASE}/#/space/games'); A.wait_for_selector('[data-start]')
        check('17 games listed', A.locator('[data-start]').count() == 17)
        A.screenshot(path=f'{SHOTS}/08-games.png')
        A.click('[data-start=rps]'); A.wait_for_url('**/space/play'); 
        B.wait_for_selector('.modal-backdrop', timeout=5000); B.click('[data-y]'); 
        A.wait_for_selector('[data-c=rock]', timeout=6000); B.wait_for_selector('[data-c=rock]', timeout=6000)
        dismiss_rules(A); dismiss_rules(B)
        for _ in range(3):
            A.click('[data-c=rock]'); B.click('[data-c=scissors]'); A.wait_for_timeout(500)
            if A.locator('.result-card').count(): break
        A.wait_for_selector('.result-card', timeout=5000); check('rps finished with winner', 'فزت' in A.inner_text('.result-card') and 'فاز' in B.inner_text('.result-card'))
        A.screenshot(path=f'{SHOTS}/09-rps-over.png')
        errs_before = len(errors)
        A.click('[data-rematch]'); A.wait_for_selector('[data-c=rock]', timeout=5000); check('rematch works', True)
        A.click('[data-leave]'); A.click('[data-ok]'); A.wait_for_url('**/space/games'); B.wait_for_url('**/space/games', timeout=5000); check('leave closes for both', True)
        browser_pass = True
        # كل لعبة: تبدأ وتُعرض واجهتها بلا أخطاء
        A.wait_for_selector('[data-start]'); A.wait_for_timeout(300)
        keys = A.eval_on_selector_all('[data-start]', 'els=>els.map(e=>e.dataset.start)')
        for k in keys:
            A.goto(f'{BASE}/#/space/games'); A.wait_for_selector('[data-start]')
            B.goto(f'{BASE}/#/space/games')
            A.click(f'[data-start={k}]'); A.wait_for_url('**/space/play')
            B.wait_for_selector('.modal-backdrop', timeout=5000); B.click('[data-y]')
            A.wait_for_selector('#g-stage > *', timeout=8000)
            B.wait_for_selector('#g-stage > *', timeout=8000)
            dismiss_rules(A); dismiss_rules(B)
            A.wait_for_timeout(500)
            A.screenshot(path=f'{SHOTS}/g-{k}.png')
            check(f'game UI mounts: {k}', A.locator('#g-stage *').count() > 2 and B.locator('#g-stage *').count() > 2)
            A.click('[data-leave]'); A.click('[data-ok]'); A.wait_for_url('**/space/games'); B.wait_for_url('**/space/games', timeout=5000)
        # بطاقات وهدايا
        A.goto(f'{BASE}/#/space/cards'); A.wait_for_selector('[data-send]'); A.fill('#msg', 'أحبك كثيرًا'); A.screenshot(path=f'{SHOTS}/dbg-cards.png', full_page=True); A.click('[data-send]')
        B.wait_for_selector('.toast', timeout=5000)
        B.goto(f'{BASE}/#/space/cards'); B.wait_for_selector('[data-open]'); B.click('[data-open]'); B.wait_for_selector('.modal .love-card', timeout=4000); check('love card opens', 'أحبك' in B.inner_text('.modal'))
        B.screenshot(path=f'{SHOTS}/10-card-open.png'); B.keyboard.press('Escape')
        A.goto(f'{BASE}/#/space/gifts'); A.wait_for_selector('[data-gift]'); A.click('[data-gift=frame_gold]'); A.click('[data-send]')
        B.wait_for_selector('.gift-3d', timeout=5000); check('gift received animation', True)
        B.click('.gift-3d'); B.click('.gift-3d')
        B.goto(f'{BASE}/#/space/gifts'); B.wait_for_selector('[data-equip=frame_gold]'); B.click('[data-equip=frame_gold]'); B.wait_for_timeout(600)
        check('frame equipped', B.locator('.avatar .frame').count() >= 1)
        A.goto(f'{BASE}/#/profile'); A.wait_for_selector('.profile-cover'); A.screenshot(path=f'{SHOTS}/11-profile.png')
        check('achievements earned', A.locator('.ach:not(.locked)').count() >= 3)
        # انقطاع الاتصال: يعمل الشات بعد العودة
        A.goto(f'{BASE}/#/space'); A.wait_for_selector('.space'); cb.set_offline(True); B.wait_for_timeout(500); cb.set_offline(False); B.wait_for_timeout(2500)
        A.fill('#text', 'بعد الانقطاع'); A.press('#text', 'Enter'); B.click('#fab') if B.locator('.chat-panel.open').count() == 0 else None
        B.wait_for_selector('.msg:has-text("بعد الانقطاع")', timeout=8000); check('reconnect restores chat', True)
        # إنهاء الجلسة
        A.click('[data-end]'); A.click('[data-ok]'); A.wait_for_url('**/home', timeout=6000); B.wait_for_url('**/home', timeout=6000)
        check('end session returns both home', True)
        B.keyboard.press('Escape'); B.goto(f'{BASE}/#/join'); B.fill('#code', code); B.click('button[type=submit]'); B.wait_for_selector('#err:not(:empty)'); check('ended code unusable', 'انتهت' in B.inner_text('#err'))
        blocked = b.new_context()
        C = blocked.new_page(); watch(C, 'blocked-storage')
        C.add_init_script("""Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('Access denied', 'SecurityError'); } });""")
        C.goto(BASE); C.wait_for_selector('.brand-word', timeout=8000)
        check('landing renders when localStorage is blocked', C.locator('.brand-word').count() == 1)
        blocked.close()
        offline = b.new_context()
        D = offline.new_page(); watch(D, 'supabase-offline')
        D.route('**/js/config.js', lambda route: route.fulfill(
            content_type='application/javascript',
            body="export const config = { isPages: true, supabaseUrl: 'https://example.supabase.co', supabaseAnonKey: 'public-test' };",
        ))
        D.route('https://cdn.jsdelivr.net/**', lambda route: route.abort())
        D.goto(BASE); D.wait_for_selector('.brand-word', timeout=8000)
        check('landing renders when Supabase SDK cannot load', D.locator('.brand-word').count() == 1)
        offline.close()
        b.close()
finally:
    srv.terminate()
bad = [e for e in errors if 'Failed to load resource' not in e]
expected_http = lambda failure: (
    'HTTP 401 ' in failure and '/api/auth/me' in failure
    or 'HTTP 400 ' in failure and '/api/sessions/join' in failure
    or 'HTTP 404 ' in failure and '/api/sessions/join' in failure
)
unexpected_http = [failure for failure in http_failures if not expected_http(failure)]
print('\nunexpected console errors:', len(bad)); [print(' ', e[:220]) for e in bad[:15]]
print('unexpected HTTP failures:', len(unexpected_http)); [print(' ', e) for e in unexpected_http]
fails = [n for n, ok in results if not ok]
print(f'\n{len(results)-len(fails)}/{len(results)} passed'); sys.exit(1 if fails or bad or unexpected_http else 0)
