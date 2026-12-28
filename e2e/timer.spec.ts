/// <reference lib="dom" />
// page.evaluate callbacks run in the renderer, so these files need browser types.
import type { Api } from '../src/shared/types'
import { expect, nav, quit, seedProject, test, todayAt } from './fixtures'

type WithApi = { api: Api }

test('first run: create a project, track time with a tag, see the entry', async ({ launch }) => {
  const { page } = await launch()

  // A new user lands on Projects, since a timer needs a project.
  const projects = page.getByRole('region', { name: 'Projects' })
  await expect(projects.getByLabel('Name', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: '+ New project' }).click()
  await expect(projects.getByLabel('Name', { exact: true })).toBeFocused()
  await projects.getByLabel('Code', { exact: true }).fill('ACM-101')
  await projects.getByLabel('Name', { exact: true }).fill('Website redesign')
  await projects.getByRole('button', { name: 'Add project' }).click()
  await expect(projects.getByRole('button', { name: 'Edit Website redesign' })).toBeVisible()

  await nav(page, 'Timer').click()
  const timer = page.getByRole('region', { name: 'Timer' })
  await expect(timer.getByLabel(/^Project/)).toHaveValue(/\d+/)
  await timer.getByLabel('What are you working on?').fill('Wireframes')
  const tagInput = timer.getByLabel('Add tags')
  await tagInput.fill('design')
  await tagInput.press('Enter')
  await expect(timer.getByRole('button', { name: 'Remove tag design' })).toBeVisible()

  await timer.getByRole('button', { name: 'Start' }).click()
  await expect(timer.getByRole('button', { name: 'Stop' })).toBeVisible()
  // The clock is ticking.
  await expect(timer.getByText(/^00:00:0[1-9]$/)).toBeVisible({ timeout: 4_000 })

  // Other views show the running timer in the nav bar.
  await nav(page, 'Reports').click()
  await expect(page.getByRole('button', { name: /ACM-101 Website redesign/ })).toBeVisible()
  await nav(page, 'Timer').click()

  await timer.getByRole('button', { name: 'Stop' }).click()
  await expect(timer.getByRole('button', { name: 'Start' })).toBeVisible()
  const today = page.getByRole('region', { name: 'Latest entries' })
  await expect(today.getByText('Wireframes')).toBeVisible()
  await expect(today.getByRole('button', { name: 'Remove tag design' })).toBeVisible()
  // The timer bar clears for the next task.
  await expect(timer.getByLabel('What are you working on?')).toHaveValue('')
})

test('edits an entry’s times, including one that runs past midnight', async ({ launch }) => {
  const t = await launch()
  const { page } = t
  const projectId = await seedProject(t)
  await page.evaluate(
    ([projectId, start, end]) =>
      (window as unknown as WithApi).api.createEntry({ projectId, description: 'Design review', start, end, tagIds: [] }),
    [projectId, todayAt(10, 0), todayAt(11, 0)] as const
  )
  await nav(page, 'Timer').click()

  const row = page.getByRole('region', { name: 'Latest entries' }).locator('.table-row', { hasText: 'Design review' })
  await expect(row.getByLabel('Duration')).toHaveValue('1:00')

  // Each field saves on blur. Wait for the save before the next edit: the row
  // reloads from the database when it lands, as it does for a person tabbing across.
  await row.getByLabel('Start time').fill('09:00')
  await row.getByLabel('Start time').blur()
  await expect(row.getByLabel('Duration')).toHaveValue('2:00')
  await row.getByLabel('End time').fill('10:30')
  await row.getByLabel('End time').blur()
  await expect(row.getByLabel('Duration')).toHaveValue('1:30')

  // An end earlier than the start means the entry ends the next day.
  await row.getByLabel('End time').fill('08:00')
  await row.getByLabel('End time').blur()
  await expect(row.getByLabel('Duration')).toHaveValue('23:00')

  // The change was saved, not just shown.
  const saved = await page.evaluate(() => (window as unknown as WithApi).api.listEntries({ from: new Date(0).toISOString(), to: '9999-12-31T00:00:00.000Z' }))
  expect(Date.parse(saved[0].end!) - Date.parse(saved[0].start)).toBe(23 * 3600 * 1000)

  // Changing the date moves the entry to that day, keeping its times.
  const d = new Date()
  d.setDate(d.getDate() - 3)
  const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  await row.getByLabel('Date').fill(key)
  await row.getByLabel('Date').blur()
  await expect(row.getByLabel('Date')).toHaveValue(key)
  await expect(row.getByLabel('Start time')).toHaveValue('09:00')
  const movedTo = await page.evaluate(() => (window as unknown as WithApi).api.listEntries({ from: new Date(0).toISOString(), to: '9999-12-31T00:00:00.000Z' }))
  expect(new Date(movedTo[0].start).getDate()).toBe(d.getDate())
})

test('undo brings back a deleted entry, even after starting a new timer', async ({ launch }) => {
  const t = await launch()
  const { page } = t
  const projectId = await seedProject(t)
  await page.evaluate(
    ([projectId, start, end]) =>
      (window as unknown as WithApi).api.createEntry({ projectId, description: 'Client call', start, end, tagIds: [] }),
    [projectId, todayAt(9, 0), todayAt(9, 45)] as const
  )
  await nav(page, 'Timer').click()

  const today = page.getByRole('region', { name: 'Latest entries' })
  await today.locator('.table-row', { hasText: 'Client call' }).getByRole('button', { name: 'Delete entry' }).click()
  const toast = page.getByRole('status').filter({ hasText: 'Entry deleted' })
  await expect(toast).toBeVisible()
  await expect(page.getByText('No entries yet')).toBeVisible()

  // Start a timer before undoing: this used to reuse the deleted entry's id and make Undo fail.
  const timer = page.getByRole('region', { name: 'Timer' })
  await timer.getByRole('button', { name: 'Start' }).click()
  await expect(timer.getByRole('button', { name: 'Stop' })).toBeVisible()

  await toast.getByRole('button', { name: 'Undo' }).click()
  await expect(today.getByText('Client call')).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: /went wrong|constraint/i })).toHaveCount(0)
  // The new timer is still running.
  await expect(timer.getByRole('button', { name: 'Stop' })).toBeVisible()
})

test('entries sort by a clicked column and columns resize, and both are remembered', async ({ launch }) => {
  const t = await launch()
  const { page } = t
  const projectId = await seedProject(t)
  for (const [desc, h, m] of [['Bravo', 9, 0], ['Alpha', 10, 0], ['Charlie', 8, 0]] as const) {
    await page.evaluate(
      ([projectId, description, start, end]) => (window as unknown as WithApi).api.createEntry({ projectId, description, start, end, tagIds: [] }),
      [projectId, desc, todayAt(h, 0), todayAt(h, m + 30)] as const
    )
  }
  await nav(page, 'Timer').click()
  const list = page.getByRole('region', { name: 'Latest entries' })
  const descs = () => list.locator('.table-row').getByLabel('Description').allInnerTexts()

  // Newest first by default.
  await expect.poll(descs).toEqual(['Alpha', 'Bravo', 'Charlie'])
  const descHead = list.getByRole('button', { name: /^Description and tags column/ })
  await descHead.click()
  await expect.poll(descs).toEqual(['Alpha', 'Bravo', 'Charlie'])
  await expect(descHead).toHaveAccessibleName(/sorted A to Z/)
  await descHead.click()
  await expect.poll(descs).toEqual(['Charlie', 'Bravo', 'Alpha'])
  await list.getByRole('button', { name: /^Time column/ }).click()
  await expect.poll(descs).toEqual(['Charlie', 'Bravo', 'Alpha'])

  // Drag the Date column's edge to widen it.
  const dateHead = list.locator('.col-head').first()
  const before = (await dateHead.boundingBox())!.width
  const handle = list.getByRole('separator', { name: 'Resize Date column' })
  const box = (await handle.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2, { steps: 5 })
  await page.mouse.up()
  await expect.poll(async () => Math.round((await dateHead.boundingBox())!.width - before)).toBe(60)

  // Both survive leaving the view.
  await nav(page, 'Reports').click()
  await nav(page, 'Timer').click()
  await expect.poll(descs).toEqual(['Charlie', 'Bravo', 'Alpha'])
  await expect.poll(async () => Math.round((await dateHead.boundingBox())!.width - before)).toBe(60)

  // Double-click resets the width.
  await handle.dblclick()
  await expect.poll(async () => Math.round((await dateHead.boundingBox())!.width)).toBe(Math.round(before))
})

test('typing a duration rounds it and moves the end time', async ({ launch }) => {
  const t = await launch()
  const { page } = t
  const projectId = await seedProject(t)
  await page.evaluate(() => (window as unknown as WithApi).api.updateSettings({ roundingMinutes: 15, roundingMode: 'up' }))
  await page.evaluate(
    ([projectId, start, end]) => (window as unknown as WithApi).api.createEntry({ projectId, description: 'Planning', start, end, tagIds: [] }),
    [projectId, todayAt(9, 0), todayAt(10, 0)] as const
  )
  await nav(page, 'Timer').click()
  const row = page.getByRole('region', { name: 'Latest entries' }).locator('.table-row', { hasText: 'Planning' })
  const duration = row.getByLabel('Duration')
  await expect(duration).toHaveValue('1:00')

  // 1:20 rounds up to 1:30; the start stays, the end moves.
  await duration.fill('1:20')
  await duration.press('Enter')
  await expect(duration).toHaveValue('1:30')
  await expect(row.getByLabel('Start time')).toHaveValue('09:00')
  await expect(row.getByLabel('End time')).toHaveValue('10:30')

  // Other formats work too.
  await duration.fill('2h')
  await duration.press('Enter')
  await expect(row.getByLabel('End time')).toHaveValue('11:00')

  // Nonsense is rejected and the old value comes back.
  await duration.fill('soon')
  await duration.press('Enter')
  await expect(page.getByRole('status').filter({ hasText: 'Enter a duration' })).toBeVisible()
  await expect(duration).toHaveValue('2:00')

  // Escape cancels an edit.
  await duration.fill('3:00')
  await duration.press('Escape')
  await expect(duration).toHaveValue('2:00')
  await expect(row.getByLabel('End time')).toHaveValue('11:00')
})

test('a running timer survives quitting and relaunching', async ({ launch }) => {
  const first = await launch()
  await seedProject(first)
  await nav(first.page, 'Timer').click()
  const timer1 = first.page.getByRole('region', { name: 'Timer' })
  await timer1.getByLabel('What are you working on?').fill('Long task')
  await timer1.getByRole('button', { name: 'Start' }).click()
  await expect(timer1.getByRole('button', { name: 'Stop' })).toBeVisible()
  await quit(first.app)

  const second = await launch()
  // With a project in the database the app opens on the timer.
  const timer2 = second.page.getByRole('region', { name: 'Timer' })
  await expect(timer2.getByRole('button', { name: 'Stop' })).toBeVisible()
  await expect(timer2.getByLabel('What are you working on?')).toHaveValue('Long task')
  await expect(timer2.getByText(/^00:00:\d\d$/)).not.toHaveText('00:00:00')
})

test('pauses and resumes the timer', async ({ launch }) => {
  const t = await launch()
  const { page } = t
  await seedProject(t)
  await nav(page, 'Timer').click()
  const timer = page.getByRole('region', { name: 'Timer' })
  const button = (name: string) => timer.getByRole('button', { name, exact: true })
  await expect(button('Pause')).toHaveCount(0)
  await timer.getByLabel('What are you working on?').fill('Deep work')
  await button('Start').click()
  await expect(timer.getByText('00:00:02')).toBeVisible()
  await button('Pause').click()

  // Paused: the clock holds, the details stay, and nothing is running.
  await expect(button('Resume')).toBeVisible()
  await expect(button('Stop')).toBeVisible()
  const clock = timer.getByText(/^\d\d:\d\d:\d\d$/)
  const held = await clock.textContent()
  await page.waitForTimeout(1500)
  await expect(clock).toHaveText(held!)
  expect(await page.evaluate(() => (window as unknown as WithApi).api.getRunning())).toBeNull()

  // Still paused after visiting another view.
  await nav(page, 'Reports').click()
  await nav(page, 'Timer').click()
  await expect(clock).toHaveText(held!)
  await expect(timer.getByLabel('What are you working on?')).toHaveValue('Deep work')

  // Resuming continues the clock in a new entry.
  await button('Resume').click()
  await expect(button('Pause')).toBeVisible()
  expect((await clock.textContent())! >= held!).toBe(true)
  await button('Pause').click()
  await button('Stop').click()
  await expect(button('Start')).toBeVisible()
  await expect(clock).toHaveText('00:00:00')
  await expect(timer.getByLabel('What are you working on?')).toHaveValue('')
  const entries = await page.evaluate(() => (window as unknown as WithApi).api.listEntries({ from: new Date(0).toISOString(), to: '9999-12-31T00:00:00.000Z' }))
  expect(entries.map((e) => e.description)).toEqual(['Deep work', 'Deep work'])
  expect(entries.every((e) => e.end !== null)).toBe(true)
})

test('the play button on a past entry adds time to it', async ({ launch }) => {
  const t = await launch()
  const { page } = t
  const projectId = await seedProject(t)
  await page.evaluate(
    async ([projectId, start, end]) => {
      const { api } = window as unknown as WithApi
      const tag = await api.createTag('design')
      await api.createEntry({ projectId, description: 'Client call', start, end, tagIds: [tag.id] })
    },
    [projectId, todayAt(9, 0), todayAt(9, 45)] as const
  )
  await nav(page, 'Timer').click()
  const row = page.getByRole('region', { name: 'Latest entries' }).locator('.table-row', { hasText: 'Client call' })
  await row.getByRole('button', { name: 'Resume entry' }).click()

  const timer = page.getByRole('region', { name: 'Timer' })
  await expect(timer.getByRole('button', { name: 'Pause' })).toBeVisible()
  await expect(timer.getByLabel('What are you working on?')).toHaveValue('Client call')
  await expect(timer.getByRole('button', { name: 'Remove tag design' })).toBeVisible()
  // The clock carries on from the entry's 45 minutes.
  await expect(timer.getByText(/^00:45:0[1-9]$/)).toBeVisible()

  await timer.getByRole('button', { name: 'Stop' }).click()
  await expect(timer.getByRole('button', { name: 'Start' })).toBeVisible()
  const entries = await page.evaluate(() => (window as unknown as WithApi).api.listEntries({ from: new Date(0).toISOString(), to: '9999-12-31T00:00:00.000Z' }))
  expect(entries).toHaveLength(1)
  expect(entries[0].start).toBe(todayAt(9, 0))
  expect(Date.parse(entries[0].end!)).toBeGreaterThan(Date.parse(todayAt(9, 45)))
  await expect(row).toHaveCount(1)
})

test('the play button on a past entry becomes a stop button while it runs', async ({ launch }) => {
  const t = await launch()
  const { page } = t
  const projectId = await seedProject(t)
  await page.evaluate(
    async ([projectId, start, mid, end]) => {
      const { api } = window as unknown as WithApi
      await api.createEntry({ projectId, description: 'Client call', start, end: mid, tagIds: [] })
      await api.createEntry({ projectId, description: 'Planning', start: mid, end, tagIds: [] })
    },
    [projectId, todayAt(9, 0), todayAt(9, 45), todayAt(10, 0)] as const
  )
  await nav(page, 'Timer').click()
  const list = page.getByRole('region', { name: 'Latest entries' })
  const timer = page.getByRole('region', { name: 'Timer' })
  const call = list.locator('.table-row', { hasText: 'Client call' })
  const planning = list.locator('.table-row', { hasText: 'Planning' })
  const play = (row: typeof call) => row.getByRole('button', { name: 'Resume entry' })
  const stop = (row: typeof call) => row.getByRole('button', { name: 'Stop timer' })
  const topStop = timer.getByRole('button', { name: 'Stop' })

  await play(call).click()
  await expect(stop(call)).toBeVisible()
  await expect(topStop).toBeVisible()
  await expect(play(planning)).toBeVisible()
  const bg = (el: Element) => getComputedStyle(el).backgroundColor
  expect(await stop(call).evaluate(bg)).toBe(await topStop.evaluate(bg))

  // Stopping from the row stops and clears the timer at the top.
  await stop(call).click()
  await expect(play(call)).toBeVisible()
  await expect(timer.getByRole('button', { name: 'Start' })).toBeVisible()
  await expect(topStop).toHaveCount(0)
  await expect(timer.getByLabel('What are you working on?')).toHaveValue('')

  // Resuming another entry moves the stop button to it.
  await play(call).click()
  await expect(stop(call)).toBeVisible()
  await play(planning).click()
  await expect(stop(planning)).toBeVisible()
  await expect(play(call)).toBeVisible()

  // Pausing or stopping at the top turns it back into a play button.
  await timer.getByRole('button', { name: 'Pause' }).click()
  await expect(play(planning)).toBeVisible()
  await timer.getByRole('button', { name: 'Resume' }).click()
  await expect(stop(planning)).toBeVisible()
  await topStop.click()
  await expect(play(planning)).toBeVisible()
})
