import { expect, test } from '@playwright/test';

test.describe('StudyVerse AI End-to-End Workflows', () => {
  test('first-time signup, navigation, material ingestion, rooms, focus music, buddy & mobile a11y', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // Mock AI Studio endpoints for deterministic E2E workflow verification
    await page.route('**/api/ai/notes', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            chapterTitle: 'Cellular Respiration Mastery',
            introduction: 'Cells convert glucose and oxygen into usable ATP energy.',
            topics: [
              { title: 'Glycolysis', explanation: 'Breaks glucose into pyruvate in cytosol.', keyTakeaway: 'Produces 2 ATP' },
            ],
            definitions: [{ term: 'ATP', definition: 'Primary energy currency of the cell.' }],
            keyPoints: ['Oxidative phosphorylation generates the highest ATP yield.'],
            examples: [],
            advantagesDisadvantages: { advantages: [], disadvantages: [] },
            formulas: [],
            summary: 'Cellular respiration powers eukaryotic cell metabolism.',
            examQuestions: [],
          },
        }),
      });
    });

    await page.route('**/api/ai/flashcards', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            cards: [
              {
                front: 'Where does glycolysis occur?',
                back: 'In the cytosol.',
                topic: 'Cellular Respiration',
                difficulty: 'easy',
                sourceRef: 'Test Chapter',
              },
            ],
          },
        }),
      });
    });

    await page.route('**/api/ai/quiz', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            title: 'Respiration Check',
            questions: [
              {
                question: 'Which organelle drives oxidative phosphorylation?',
                options: ['Ribosome', 'Mitochondria', 'Golgi', 'Lysosome'],
                correctIndex: 1,
                explanation: 'Mitochondria house the electron transport chain.',
                topic: 'Bioenergetics',
                sourceRef: 'Test Chapter',
              },
            ],
          },
        }),
      });
    });

    // 0. Public Overview page landmarks & SEO check
    await page.goto('/overview');
    await expect(page.locator('main#main-content')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // 1. First visit opens Sign Up page with accessible main landmark & empty fields
    await page.goto('/');
    await expect(page).toHaveURL(/\/auth$/);
    await expect(page.locator('main#auth-main')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: /Create your StudyVerse account/i })).toBeVisible();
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

    // 7.5 AI Notes, Flashcards & Quiz end-to-end UI workflows
    await page.getByRole('link', { name: 'AI Notes' }).first().click();
    await expect(page).toHaveURL(/\/notes$/);
    await page.getByRole('button', { name: /Generate AI Notes/i }).first().click();
    await expect(page.getByText('Cellular Respiration Mastery').first()).toBeVisible();

    await page.getByRole('link', { name: 'Flashcards' }).first().click();
    await expect(page).toHaveURL(/\/flashcards$/);
    await page.getByRole('button', { name: /Generate Flashcards/i }).first().click();
    await expect(page.getByText('Where does glycolysis occur?').first()).toBeVisible();

    await page.getByRole('link', { name: 'Quiz Generator' }).first().click();
    await expect(page).toHaveURL(/\/quiz$/);
    await page.getByRole('button', { name: /Generate Quiz/i }).first().click();
    await expect(page.getByText('Which organelle drives oxidative phosphorylation?').first()).toBeVisible();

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

    // 10. Sign out / Logout workflow returns cleanly to /auth
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.getByRole('button', { name: /User profile menu/i }).click();
    await page.getByRole('button', { name: /Sign Out/i }).click();
    await expect(page).toHaveURL(/\/auth$/);

    expect(pageErrors).toEqual([]);
  });
});
