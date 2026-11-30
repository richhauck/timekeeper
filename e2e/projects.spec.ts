/// <reference lib="dom" />
// page.evaluate callbacks run in the renderer, so these files need browser types.
import type { Api } from '../src/shared/types'
import { expect, nav, seedProject, test } from './fixtures'

type WithApi = { api: Api }

const projectColor = (page: import('@playwright/test').Page, id: number) =>
  page.evaluate(async (id) => (await (window as unknown as WithApi).api.getCatalog()).projects.find((p) => p.id === id)?.color, id)

test('clicking a project’s color opens a picker; Cancel keeps it, Save changes it', async ({ launch }) => {
  const t = await launch()
  const { page } = t
  const id = await seedProject(t)
  await nav(page, 'Projects').click()
  const before = await projectColor(page, id)

  const open = page.getByRole('button', { name: 'Change color for Website redesign' })
  const dialog = page.getByRole('dialog', { name: /Color for/ })

  await open.click()
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Purple' }).click()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toBeHidden()
  expect(await projectColor(page, id)).toBe(before)

  await open.click()
  await dialog.getByLabel('Hex color').fill('#123456')
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  expect(await projectColor(page, id)).toBe(before)

  await open.click()
  await dialog.getByRole('button', { name: 'Purple' }).click()
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
  await expect.poll(() => projectColor(page, id)).toBe('#7A4FC9')
})
