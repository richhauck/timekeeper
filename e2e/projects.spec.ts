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

test('the pencil edits a project in its row; Cancel reverts, Save keeps', async ({ launch }) => {
  const t = await launch()
  const { page } = t
  await seedProject(t)
  await nav(page, 'Projects').click()
  const projects = page.getByRole('region', { name: 'Projects' })

  await projects.getByRole('button', { name: 'Edit Website redesign' }).click()
  await projects.getByLabel('Name', { exact: true }).fill('Throwaway')
  await projects.getByRole('button', { name: 'Cancel' }).click()
  await expect(projects.getByText('Website redesign')).toBeVisible()

  await projects.getByRole('button', { name: 'Edit Website redesign' }).click()
  await projects.getByLabel('Code', { exact: true }).fill('ACM-202')
  await projects.getByLabel('Name', { exact: true }).fill('Brand refresh')
  await projects.getByRole('button', { name: 'Save' }).click()
  await expect(projects.getByRole('button', { name: 'Edit Brand refresh' })).toBeVisible()
  await expect(projects.getByText('ACM-202')).toBeVisible()

  // Escape leaves edit mode without saving.
  await projects.getByRole('button', { name: 'Edit Brand refresh' }).click()
  await projects.getByLabel('Name', { exact: true }).fill('Nope')
  await page.keyboard.press('Escape')
  await expect(projects.getByText('Brand refresh')).toBeVisible()
})

test('a new-entry row opens only from the New button, not when switching tabs', async ({ launch }) => {
  const t = await launch()
  const { page } = t
  await seedProject(t)
  await nav(page, 'Projects').click()
  const tab = (name: string) => page.getByRole('tab', { name: new RegExp(`^${name}`) })

  // Opening a new project, then leaving, must not carry over to the other tabs.
  await page.getByRole('button', { name: '+ New project' }).click()
  await expect(page.getByRole('button', { name: 'Add project' })).toBeVisible()

  await tab('Clients').click()
  await expect(page.getByRole('button', { name: 'Add client' })).toHaveCount(0)
  await tab('Tags').click()
  await expect(page.getByLabel('Tag name')).toHaveCount(0)
  await tab('Projects').click()
  await expect(page.getByRole('button', { name: 'Add project' })).toHaveCount(0)

  await tab('Clients').click()
  await page.getByRole('button', { name: '+ New client' }).click()
  await expect(page.getByRole('button', { name: 'Add client' })).toBeVisible()
})
