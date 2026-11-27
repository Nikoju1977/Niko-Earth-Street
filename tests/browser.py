"""Local UI checks; network failure is intentional, no claim of live provider validation."""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(Path(__file__).resolve().parents[1])))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage'])
        page=browser.new_page(viewport={'width':1000,'height':750})
        page.route('https://**/*',lambda route:route.abort())
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(base+'/globe.html?lat=48.85&lon=2.35')
        page.wait_for_function("document.querySelector('#status').textContent.includes('indisponible')")
        assert page.locator('#lat').input_value()=='48.85000'
        page.locator('#earth').focus();page.keyboard.press('ArrowRight');page.keyboard.press('Enter')
        assert page.locator('#lon').input_value()=='7.35000'
        page.locator('#lat').fill('47.55');page.locator('#lon').fill('-1.4');page.get_by_role('button',name='Explorer la rue').click()
        page.wait_for_url('**/index.html?lat=47.55&lon=-1.4')
        page.wait_for_function("document.querySelector('#status').textContent.includes('connexion requise')")
        assert len(errors)==1 and ('import' in errors[0].lower() or 'fetch' in errors[0].lower()),errors
        print('PASS: globe, rotation clavier, destination, lien rue, message de panne CDN')
        browser.close()
finally: server.shutdown()
