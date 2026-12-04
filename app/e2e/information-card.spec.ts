import { expect, test } from '@playwright/test';
import { contentSaveButton, openAuthenticatedAdmin, openPreviewContentCard, preservePageData, saveEditorChanges } from './helpers';

test('keeps information text editable and identical in the live preview', async ({ page }) => {
  await openAuthenticatedAdmin(page);
  const restore = await preservePageData(page);
  const previousIds = new Set((await (await page.request.get('/api/links')).json()).map((link: { id: string }) => String(link.id)));
  try {
    await page.getByRole('button', { name: 'Content', exact: true }).click();
    await page.getByRole('button', { name: 'Add content' }).click();
    await page.getByRole('dialog', { name: 'Add content' }).getByRole('button', { name: /^Text/ }).click();
    // A blank text card enters the public preview after it has content.
    const textCard = page.locator('.visual-site-editor__inspector .admin-block-editor-shell');

    const informationText = textCard.getByLabel('Information text');
    await expect(informationText).toBeVisible();
    await expect(informationText).toHaveValue('');
    await informationText.fill('Opening hours\nMonday to Friday, 09:00-18:00');

    const addedIds = () => page.locator('.visual-site-editor__canvas [data-public-editor-link-id]').evaluateAll((cards, previous) =>
      cards.map(card => card.getAttribute('data-public-editor-link-id')!).filter(id => !previous.includes(id)), [...previousIds] as string[]);
    await expect.poll(addedIds).toHaveLength(1);
    const [cardId] = await addedIds();
    const preview = page.locator(`.visual-site-editor__canvas [data-public-editor-link-id="${cardId}"]`);
    await expect(preview).toContainText('Opening hours');
    await expect(preview).toContainText('Monday to Friday');

    await expect(textCard.getByRole('button', { name: 'Save', exact: true })).toHaveCount(0);
    const saveContent = contentSaveButton(page);
    await expect(saveContent).toBeEnabled();
    await saveEditorChanges(page);
    await expect(preview).toContainText('Opening hours');
    await page.reload();
    await page.getByRole('button', { name: 'Content', exact: true }).click();
    const savedPreview = page.locator(`.visual-site-editor__canvas [data-public-editor-link-id="${cardId}"]`);
    const { editor: savedCard } = await openPreviewContentCard(page, savedPreview);
    await savedCard.getByLabel('Information text').fill('Temporary change');
    await expect(saveContent).toBeEnabled();
    await page.locator('.admin-profile-save-float').getByRole('button', { name: 'Revert' }).click();
    await expect(saveContent).toHaveCount(0);
  } finally { await restore(); }
});
