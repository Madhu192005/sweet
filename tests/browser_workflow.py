from uuid import uuid4
from datetime import date, timedelta
from pathlib import Path
import subprocess
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
email = f'phase3-{uuid4()}@example.invalid'
pw = str(uuid4())
with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome', headless=True)
    page = browser.new_page(viewport={'width': 1280, 'height': 800})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(8000)
    def button(name):
        if name in ['Daily', 'Previous month', 'Month to date']:
            return page.get_by_role('tab', name=name, exact=True)
        return page.get_by_role('button', name=name, exact=True)
    def login(password):
        page.get_by_label('Email address').fill(email)
        page.get_by_label('Password', exact=True).fill(password)
        button('Sign in').click()
    def select_day(day):
        page.get_by_label('Selected date').fill(day)
        expect(button('Add reading')).to_be_enabled()
    def stats(values):
        highest, lowest, average, count = values
        expect(page.locator('.metric strong')).to_have_text([str(highest), str(lowest), f'{average:.1f}', str(count)])
    def trend(count, slot, value):
        points = page.locator('.trend .recharts-line-dot')
        expect(points).to_have_count(count)
        points.last.hover(force=True)
        tooltip = page.locator('.trend-tooltip')
        expect(tooltip).to_contain_text(slot)
        expect(tooltip).to_contain_text(f'{value} mg/dL')
        expect(tooltip).to_contain_text('2025' if value == 90 else '2026')
    def add(value, slot=None):
        button('Add reading').click()
        if slot:
            page.get_by_label('Time slot').select_option(slot)
        page.get_by_label('Glucose (mg/dL)').fill(str(value))
        button('Save reading').click()
    try:
        page.goto('http://127.0.0.1:4173/dashboard')
        expect(page).to_have_url('http://127.0.0.1:4173/login')
        page.get_by_role('link', name='Create an account').click()
        page.get_by_label('Name', exact=True).fill('Robin Example')
        page.get_by_label('Email address').fill(email)
        page.get_by_label('Password', exact=True).fill(pw)
        page.get_by_label('Confirm password').fill('different')
        button('Create account').click()
        expect(page.get_by_role('alert')).to_contain_text('do not match')
        page.get_by_label('Confirm password').fill(pw)
        button('Create account').click()
        expect(page.get_by_role('status')).to_contain_text('Account created')
        login('wrong')
        expect(page.get_by_role('alert')).to_contain_text('Invalid email or password')
        login(pw)
        expect(page).to_have_url('http://127.0.0.1:4173/dashboard')
        expect(page.get_by_text('No readings yet')).to_be_visible()
        pending = []
        page.route('**/api/readings?*', lambda route: pending.append(route), times=1)
        page.get_by_role('tab', name='Month to date').click()
        expect(page.get_by_text('Loading readings…')).to_be_visible()
        page.wait_for_function("document.querySelector('[role=tabpanel]').getAttribute('aria-busy') === 'true'")
        for _ in range(80):
            if pending:
                break
            page.wait_for_timeout(25)
        assert pending, 'Expected a real report request'
        pending.pop().continue_()
        expect(page.get_by_text('No readings yet')).to_be_visible()
        for period in ['Previous month', 'Month to date', 'Daily']:
            button(period).click()
            expect(page.get_by_text('No readings for this period yet.')).to_be_visible()
            expect(page.locator('.trend')).to_have_count(0)
        tomorrow = (date.today() + timedelta(days=1)).isoformat()
        page.get_by_label('Selected date').fill(tomorrow)
        expect(page.get_by_role('alert')).to_contain_text('cannot be in the future')
        expect(button('Add reading')).to_be_disabled()
        select_day('2025-12-31')
        add('')
        expect(page.get_by_role('alert')).to_contain_text('Glucose value is required')
        for invalid in ['39', '120.5', '601']:
            page.get_by_label('Glucose (mg/dL)').fill(invalid)
            button('Save reading').click()
            expect(page.get_by_role('alert')).to_contain_text('whole number between 40 and 600')
        page.get_by_label('Glucose (mg/dL)').fill('90')
        page.locator('dialog input[name=date]').fill(tomorrow)
        button('Save reading').click()
        expect(page.get_by_role('alert')).to_contain_text('cannot be in the future')
        button('Cancel').click()
        add(90)
        stats([90,90,90,1])
        select_day('2026-01-01')
        add(100)
        stats([100,100,100,1])
        select_day('2026-01-02')
        add(120)
        stats([120,120,120,1])
        add(125, 'Morning (fasting)')
        expect(page.get_by_role('alert')).to_contain_text('already exists')
        page.get_by_label('Time slot').select_option('After breakfast')
        page.get_by_label('Glucose (mg/dL)').fill('601')
        button('Save reading').click()
        assert not page.get_by_label('Glucose (mg/dL)').evaluate('el => el.validity.valid')
        page.get_by_label('Glucose (mg/dL)').fill('130')
        posts = []
        page.on('request', lambda req: posts.append(req.url) if req.method == 'POST' and req.url.endswith('/api/readings') else None)
        page.locator('dialog form').evaluate('form => {form.requestSubmit(); form.requestSubmit()}')
        stats([130,120,125,2])
        assert len(posts) == 1
        add(140)
        stats([140,120,130,3])
        button('Month to date').click()
        trend(4, 'After lunch', 140)
        add(150)
        trend(5, 'After dinner', 150)
        button('Daily').click()
        stats([150,120,135,4])
        expect(button('Add reading')).to_be_disabled()
        expect(page.get_by_text('Daily limit reached.', exact=False)).to_be_visible()
        expect(page.locator('.reading-list strong')).to_have_text([
            'Morning (fasting)', 'After breakfast', 'After lunch', 'After dinner'
        ])
        button('Month to date').click()
        stats([150,100,128,5])
        button('Previous month').click()
        stats([90,90,90,1])
        trend(1, 'Morning (fasting)', 90)
        expect(page.locator('.reading-list li')).to_have_count(4)
        button('Month to date').click()
        button('edit After dinner').click()
        page.locator('dialog input[name=date]').fill(tomorrow)
        button('Save reading').click()
        expect(page.get_by_role('alert')).to_contain_text('cannot be in the future')
        page.locator('dialog input[name=date]').fill('2026-01-02')
        page.get_by_label('Glucose (mg/dL)').fill('160')
        button('Save reading').click()
        stats([160,100,130,5])
        trend(5, 'After dinner', 160)
        button('delete After dinner').click()
        button('Cancel').click()
        expect(page.locator('.reading-list li')).to_have_count(4)
        button('delete After dinner').click()
        button('Delete reading').click()
        stats([140,100,122.5,4])
        trend(4, 'After lunch', 140)
        select_day('2026-01-01')
        stats([100,100,100,1])
        trend(1, 'Morning (fasting)', 100)
        page.reload()
        select_day('2026-01-02')
        stats([140,120,130,3])
        page.set_viewport_size({'width':360,'height':760})
        button('Month to date').click()
        trend(4, 'After lunch', 140)
        expect(page.locator('.trend svg.recharts-surface').first).to_be_in_viewport()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        button('Add reading').click()
        expect(page.get_by_role('dialog')).to_be_in_viewport()
        button('Cancel').click()
        button('Log out').click()
        page.goto('http://127.0.0.1:4173/dashboard')
        expect(button('Sign in')).to_be_visible()
        login(pw)
        expect(button('Log out')).to_be_visible()
        # Exercise the real API's expired-token response on session restore.
        token = subprocess.check_output(['node','--env-file=.env','-e',
            "console.log(require('jsonwebtoken').sign({sub:'1'},process.env.JWT_SECRET,{expiresIn:-1}))"],
            cwd=root/'server', text=True).strip()
        page.evaluate("(token) => sessionStorage.setItem('sweety.token', token)", token)
        page.reload()
        expect(page.get_by_role('status')).to_contain_text('session expired')
        expect(button('Sign in')).to_be_visible()
        assert not errors, errors
        print('Chrome workflow passed: registration, validation, login, four slots, double submit, CRUD, date boundaries, reports, persistence, mobile, logout, expired session.')
    finally:
        browser.close()
        subprocess.run(['node','--env-file=.env','--input-type=module','-e',
            "import {pool} from './src/db/pool.js'; await pool.query('DELETE FROM users WHERE email=$1',[process.argv[1]]); await pool.end()",email],
            cwd=root/'server',check=True)
