"""
Athar Al-Khair — Automated Playwright E2E Verification (360x800 & 390x844)
Usage: python scripts/e2e_verify.py
"""

import json
import re
import sys
from playwright.sync_api import sync_playwright

BASE_URL = "http://127.0.0.1:3000"


def run_viewport_suite(p, width: int, height: int) -> None:
    browser = p.chromium.launch(headless=True)
    context = browser.new_context(viewport={"width": width, "height": height})
    page = context.new_page()

    console_errors = []
    page.on(
        "console",
        lambda msg: console_errors.append(msg.text)
        if msg.type == "error" and "Failed to load resource" not in msg.text
        else None,
    )

    # Dismiss onboarding first & check Home screen
    page.goto(BASE_URL, wait_until="networkidle")
    page.evaluate("localStorage.setItem('athar_onboarding_done', 'guest')")

    # 1. Verify 5-tab bottom nav is visible and not clipped
    nav = page.locator('nav[aria-label="التنقل السريع"]')
    nav.wait_for(state="visible", timeout=5000)
    nav_box = nav.bounding_box()
    assert nav_box is not None and nav_box["y"] + nav_box["height"] <= height + 2, (
        f"Bottom nav clipped on {width}x{height}: {nav_box}"
    )

    # Verify floating companion button has clear Arabic label "رفيقك الإيماني"
    companion_btn = page.locator('button:has-text("رفيقك الإيماني")')
    companion_btn.wait_for(state="visible", timeout=5000)

    # Verify Daily Verse card on Home screen
    assert "بطاقة آية وتفسير اليوم" in page.locator("body").inner_text(), (
        "DailyVerseCard missing from Home!"
    )

    # 2. Navigate to /blood -> must open directly on Tab 1 (no-login emergency search)
    page.goto(f"{BASE_URL}/blood", wait_until="networkidle")
    body_text = page.locator("body").inner_text()
    assert "بحث عاجل (طوارئ — بدون تسجيل)" in body_text, (
        "Emergency search tab missing on /blood!"
    )
    assert "محمود إبراهيم الشريف" in body_text, (
        "Demo donors should be visible without login!"
    )

    # Filter by blood type B+ and Arabic-normalized city "كفرشريف" (matches "كفر شريف")
    page.click('button:has-text("B+")')
    page.fill('input[placeholder*="ابحث بالمدينة أو القرية"]', "كفرشريف")
    page.wait_for_timeout(300)
    filtered_text = page.locator("body").inner_text()
    assert "محمود إبراهيم الشريف" in filtered_text, (
        "Arabic-normalized search 'كفرشريف' failed to match 'كفر شريف'!"
    )
    assert "010••••••22" in filtered_text, "Phone number should be masked initially!"

    # 1-tap reveal contact -> Call & WhatsApp buttons appear
    page.click('button:has-text("إظهار الرقم والاتصال العاجل")')
    page.locator('a:has-text("اتصال مباشر")').wait_for(state="visible", timeout=3000)
    page.locator('a:has-text("واتساب عاجل")').wait_for(state="visible", timeout=3000)

    # 3. Switch to Tab 2 ("تسجيل / حساب متبرع") -> test disposable email rejection
    page.click('button:has-text("تسجيل / حساب متبرع")')
    page.fill('input[placeholder="الاسم الثلاثي"]', "أحمد محمد علي")
    page.fill('input[placeholder="ahmed_salama"]', f"user_{width}")
    page.fill('input[placeholder="8 أحرف وأرقام على الأقل"]', "Pass12345")
    page.fill('input[placeholder="010xxxxxxxx"]', "01012345678")
    page.fill('input[type="date"]', "1995-05-10")
    page.fill('input[placeholder="المدينة أو الحي أو المنطقة"]', "مدينة نصر")
    page.fill('input[placeholder="name@gmail.com"]', "test@tempmail.com")
    page.click('button[type="submit"]')

    toast_loc = page.locator("[data-sonner-toast]").first
    toast_loc.wait_for(state="visible", timeout=5000)
    toast_text = toast_loc.inner_text()
    assert "بريد إلكتروني شخصي حقيقي" in toast_text, (
        f"Expected disposable email error, got: {toast_text}"
    )

    toast_box = toast_loc.bounding_box()
    assert toast_box is not None and (toast_box["y"] + toast_box["height"]) < nav_box["y"], (
        f"Toast overlapped bottom nav: toast={toast_box}, nav={nav_box}"
    )

    # 4. Simulated network error -> zero raw supabase.co exposed
    page.route("**/auth/v1/**", lambda route: route.abort())
    page.route("**/rest/v1/**", lambda route: route.abort())
    page.fill('input[placeholder="name@gmail.com"]', "ahmed.salama.test@gmail.com")
    page.click('button[type="submit"]')
    page.wait_for_timeout(6000)
    assert "supabase.co" not in page.locator("body").inner_text().lower(), (
        "Raw supabase.co exposed in UI!"
    )

    # 5. Successful signup -> immediate switch to Login view with pre-filled email & banner
    page.unroute("**/auth/v1/**")
    page.unroute("**/rest/v1/**")
    page.route(
        "**/rest/v1/rpc/check_username_available**",
        lambda route: route.fulfill(
            status=200, content_type="application/json", body="true"
        ),
    )
    page.route(
        "**/auth/v1/signup**",
        lambda route: route.fulfill(
            status=200,
            content_type="application/json",
            body=json.dumps(
                {
                    "user": {
                        "id": "11111111-1111-1111-1111-111111111111",
                        "email": "ahmed.salama.test@gmail.com",
                        "email_confirmed_at": None,
                    },
                    "session": None,
                }
            ),
        ),
    )

    page.click('button[type="submit"]')
    page.wait_for_timeout(1000)

    assert page.locator('input[placeholder="الاسم الثلاثي"]').count() == 0, (
        "Registration form did not unmount after signup!"
    )
    login_input = page.locator('input[placeholder="username أو name@gmail.com"]')
    login_input.wait_for(state="visible", timeout=5000)
    assert login_input.input_value() == "ahmed.salama.test@gmail.com", (
        "Login email was not pre-filled!"
    )
    assert "تم إنشاء حسابك بنجاح وإرسال رسالة التفعيل" in page.locator("body").inner_text()

    # 6. Persistent session + 90-day donation rest modal
    page.evaluate(
        """localStorage.setItem('athar_alkhair_profile_v1', JSON.stringify({
            id: 'demo-persist-1',
            user_id: 'local-user',
            username: 'ahmed_salama',
            full_name: 'أحمد سلامة',
            phone: '01012345678',
            governorate: 'القاهرة',
            city_village: 'مدينة نصر',
            blood_type: 'O+',
            is_paused: false,
            total_donations: 1
        }))"""
    )
    page.reload(wait_until="networkidle")
    page.click('button:has-text("تسجيل / حساب متبرع")')
    assert "تبرعت بالدم اليوم" in page.locator("body").inner_text(), (
        "Persistent session did not survive reload!"
    )
    page.click('button:has-text("تبرعت بالدم اليوم")')
    page.locator('button:has-text("نعم، تبرعت اليوم ✓")').wait_for(state="visible", timeout=3000)
    page.click('button:has-text("نعم، تبرعت اليوم ✓")')
    page.wait_for_timeout(500)
    assert "فترة راحة طبية" in page.locator("body").inner_text(), (
        "90-day medical rest badge did not appear after donating!"
    )

    # 7. Mushaf (/quran): font controls A+/A- & "متابعة القراءة من حيث توقفت" persistence
    page.goto(f"{BASE_URL}/quran", wait_until="networkidle")
    page.locator('button[aria-label="تكبير الخط"]').wait_for(state="visible", timeout=5000)
    page.click('button[aria-label="تكبير الخط"]')
    page.fill('input[type="number"]', "2")
    page.wait_for_timeout(400)
    page.reload(wait_until="networkidle")
    assert "متابعة القراءة من حيث توقفت" in page.locator("body").inner_text(), (
        "Mushaf continue reading card did not persist!"
    )

    # 8. Prayer (/prayer): live HH:MM:SS countdown timer
    page.goto(f"{BASE_URL}/prayer", wait_until="networkidle")
    page.locator(r"text=/\d{2}:\d{2}:\d{2}/").first.wait_for(state="visible", timeout=6000)

    assert len(console_errors) == 0, f"Console errors detected: {console_errors}"
    print(f"[PASS] Playwright E2E {width}x{height}: all checks passed (0 console errors)")
    browser.close()


def main() -> int:
    with sync_playwright() as p:
        run_viewport_suite(p, 360, 800)
        run_viewport_suite(p, 390, 844)
    return 0


if __name__ == "__main__":
    sys.exit(main())
