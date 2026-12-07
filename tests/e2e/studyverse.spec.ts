import { expect, test } from '@playwright/test';

test.describe('StudyVerse AI End-to-End Workflows', () => {
  test('first-time signup, navigation, material ingestion, rooms, focus music, buddy & mobile a11y', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // 1. First visit opens Sign Up page with empty fields
    await page.goto('/');
    await expect(page).toHaveURL(/\/auth$/);
    await expect(page.getByRole('heading', { name: /Create your StudyVerse account/i })).toBeVisible();
    await expect(page.getByLabel(/Full Name/i)).toHaveValue('');
    await expect(page.getByLabel(/Email Address/i)).toHaveValue('');

    // 2. Invalid submission displays accessible validation alert
    await page.getByRole('button', { name: /Create Account & Start Studying/i }).click();
    await expect(page.getByRole('alert')).toContainText('Please enter your full name.');

    // 3. Valid signup navigates to Dashboard
    await page.getByLabel(/Full Name/i).fill('E2E Student');
    await page.getByLabel(/Email Address/i).fill('e2e@studyverse.dev');
    await page.getByLabel(/Password/i).fill('securePass123');
    await page.getByRole('button', { name: /Create Account & Start Studying/i }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.locator('main#main-content')).toBeVisible();

    // 4. Open Search dialog with Ctrl+K and close with Escape (Keyboard A11y)
    await page.keyboard.press('Control+k');
    await expect(page.getByRole('dialog', { name: 'Search StudyVerse' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Search StudyVerse' })).toBeHidden();

    // 5. Material Ingestion workflow + short-text error boundary check
    await page.getByRole('link', { name: 'My Materials' }).first().click();
    await expect(page).toHaveURL(/\/workspace$/);
    await page.getByRole('button', { name: /Paste Text/i }).click();
    await page.getByLabel(/Document \/ Chapter Title/i).fill('Test Chapter');
    await page.getByLabel(/Study Text \/ Transcript Content/i).fill('Too short');
    await page.getByRole('button', { name: /Create Study Workspace/i }).click();
    await expect(page.getByText(/at least 30 characters/i)).toBeVisible();

    await page
      .getByLabel(/Study Text \/ Transcript Content/i)
      .fill(
        'Mitochondria produce ATP through cellular respiration, converting biochemical energy from nutrients across glycolysis, the citric acid cycle, and oxidative phosphorylation.'
      );
    await page.getByRole('button', { name: /Create Study Workspace/i }).click();
    await expect(page.getByText('Test Chapter').first()).toBeVisible();

    // 6. Study Rooms creation & invalid-code error handling
    await page.getByRole('link', { name: /Study Rooms/i }).first().click();
    await expect(page).toHaveURL(/\/study-rooms$/);
    await page.getByPlaceholder('SV-XXXX').fill('SV-0000');
    await page.getByRole('button', { name: /Join Study Room/i }).click();
    await expect(page.getByText(/was not found/i)).toBeVisible();

    await page.getByPlaceholder(/Room Name/i).fill('E2E Bio Group');
    await page.getByPlaceholder(/Subject \(e\.g\./i).fill('Biology');
    await page.getByRole('button', { name: /Create Study Room/i }).click();
    await expect(page.getByText('E2E Bio Group').first()).toBeVisible();

    // 7. Focus Music & Pomodoro controls (OFF by default, toggle ON, expand)
    const focusToggle = page.getByRole('button', { name: /Turn Focus Music ON/i });
    await expect(focusToggle).toHaveAttribute('aria-pressed', 'false');
    await focusToggle.click();
    await expect(page.getByRole('button', { name: /Turn Focus Music OFF/i })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    // 8. Navigate to Analytics & Settings cleanly
    await page.getByRole('link', { name: 'Analytics' }).first().click();
    await expect(page).toHaveURL(/\/analytics$/);
    await page.getByRole('link', { name: 'Settings' }).first().click();
    await expect(page).toHaveURL(/\/settings$/);

    // 9. Mobile responsiveness check (no horizontal overflow)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/dashboard');
    await expect(page.locator('main#main-content')).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(overflow).toBe(false);
    expect(pageErrors).toEqual([]);
  });
});
