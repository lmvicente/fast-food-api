import 'dotenv/config'
import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import { restaurants, menuItems, menuItemModifiers, groceryFoods, genericFoods, genericPortions } from '../drizzle/schema.js'
import { eq, and, asc, desc, inArray, sql } from 'drizzle-orm'

const app = new Hono()
export default app

// 5432 is Supabase session mode, capped at 15 clients. 6543 shares connections.
const databaseUrl = process.env.DATABASE_URL?.replace(
  'pooler.supabase.com:5432',
  'pooler.supabase.com:6543',
)
const db = databaseUrl
  ? drizzle({ client: postgres(databaseUrl, { max: 1, prepare: false, ssl: 'require' }) })
  : undefined

function getDb() {
  if (!db) throw new Error('DATABASE_URL is not defined')
  return db
}

// ---------- helpers ----------

// "12" -> 12, anything else (NaN, "abc", "1.5", "-3") -> null
function toId(value: string | undefined) {
  const n = Number(value)
  return Number.isInteger(n) && n > 0 ? n : null
}

// ?limit= -> 1..100, default 25
function toLimit(value: string | undefined) {
  const n = Number(value ?? 25)
  return Number.isInteger(n) ? Math.min(Math.max(n, 1), 100) : 25
}

// drop the full-text search column; the app never needs it
function clean<T extends object>(row: T) {
  const { searchTsv: _, ...rest } = row as T & { searchTsv?: unknown }
  return rest
}

// Raw SQL (the search functions) returns snake_case keys and numerics as strings.
// Make those rows look like Drizzle's: camelCase keys, real numbers.
const NUMERIC_COLUMNS = new Set([
  'id', 'serving_size', 'calories', 'total_fat_g', 'saturated_fat_g', 'trans_fat_g', 'cholesterol_mg',
  'sodium_mg', 'total_carbs_g', 'dietary_fiber_g', 'sugars_g', 'protein_g',
])
function fromRaw(row: Record<string, unknown>) {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(row)) {
    if (key === 'search_tsv') continue
    const camel = key.replace(/_([a-z])/g, (_, ch: string) => ch.toUpperCase())
    out[camel] = typeof value === 'string' && NUMERIC_COLUMNS.has(key) ? Number(value) : value
  }
  return out
}

// A scanned barcode can be 12 (UPC-A), 13 (EAN-13) or 14 (GTIN-14) digits for the same product.
// USDA stores whichever the brand submitted, so try every zero-padded form.
function upcCandidates(code: string) {
  const base = code.replace(/^0+/, '')
  return [...new Set([code, ...[12, 13, 14].map((n) => base.padStart(n, '0'))])]
}

// scale a nutrient from the food's default serving to another portion
function scale(value: unknown, factor: number, digits = 1) {
  if (value === null || value === undefined) return null
  const p = 10 ** digits
  return Math.round(Number(value) * factor * p) / p
}

type MenuItemRow = typeof menuItems.$inferSelect

// Each menu item gets its modifiers ("No oil"…), [] when it has none.
// Numbers stay decimal strings, like the menu item's own.
async function withModifiers(items: MenuItemRow[]) {
  if (items.length === 0) return []
  const rows = await getDb()
    .select({
      id: menuItemModifiers.id,
      menuItemId: menuItemModifiers.menuItemId,
      label: menuItemModifiers.label,
      kind: menuItemModifiers.kind,
      calories: menuItemModifiers.calories,
      proteinG: menuItemModifiers.proteinG,
      totalCarbsG: menuItemModifiers.totalCarbsG,
      totalFatG: menuItemModifiers.totalFatG,
      dietaryFiberG: menuItemModifiers.dietaryFiberG,
    })
    .from(menuItemModifiers)
    .where(inArray(menuItemModifiers.menuItemId, items.map((item) => item.id)))
    .orderBy(asc(menuItemModifiers.sortOrder), asc(menuItemModifiers.label))
  const byItem = new Map<number, Omit<(typeof rows)[number], 'menuItemId'>[]>()
  for (const { menuItemId, ...modifier } of rows) {
    const list = byItem.get(menuItemId) ?? []
    list.push(modifier)
    byItem.set(menuItemId, list)
  }
  return items.map((item) => ({ ...item, modifiers: byItem.get(item.id) ?? [] }))
}

// ---------- app ----------

app.use('*', cors())

app.onError((err, c) => {
  console.error(err)
  return c.json({ error: err.message }, 500)
})

app.get('/', (c) => c.json({ ok: true }))

// ----- restaurants -----

app.get('/restaurants', async (c) => {
  return c.json(await getDb().select().from(restaurants).orderBy(asc(restaurants.name)))
})

// all items for a restaurant; optional ?category= (safe for categories with "/" in them)
app.get('/menu-items/:restaurantId', async (c) => {
  const restaurantId = toId(c.req.param('restaurantId'))
  if (!restaurantId) return c.json({ error: 'restaurantId must be a positive integer' }, 400)
  const category = c.req.query('category')
  const items = await getDb()
    .select()
    .from(menuItems)
    .where(
      category
        ? and(eq(menuItems.restaurantId, restaurantId), eq(sql`lower(${menuItems.category})`, category.toLowerCase()))
        : eq(menuItems.restaurantId, restaurantId),
    )
    .orderBy(asc(menuItems.category), asc(menuItems.name), asc(menuItems.id))
  return c.json(await withModifiers(items))
})

// items in one category (kept for the existing app; prefer ?category= above)
app.get('/menu-items/:restaurantId/:category', async (c) => {
  const restaurantId = toId(c.req.param('restaurantId'))
  if (!restaurantId) return c.json({ error: 'restaurantId must be a positive integer' }, 400)
  const category = c.req.param('category')
  const items = await getDb()
    .select()
    .from(menuItems)
    .where(and(eq(menuItems.restaurantId, restaurantId), eq(sql`lower(${menuItems.category})`, category.toLowerCase())))
    .orderBy(asc(menuItems.name), asc(menuItems.id))
  if (items.length === 0) return c.json({ error: 'Menu items not found' }, 404)
  return c.json(await withModifiers(items))
})

// one item (returns a one-element array, same shape as before)
app.get('/menu-items/:restaurantId/:category/:itemId', async (c) => {
  const restaurantId = toId(c.req.param('restaurantId'))
  const itemId = toId(c.req.param('itemId'))
  if (!restaurantId || !itemId) return c.json({ error: 'restaurantId and itemId must be positive integers' }, 400)
  const items = await getDb()
    .select()
    .from(menuItems)
    .where(and(eq(menuItems.restaurantId, restaurantId), eq(menuItems.id, itemId)))
  if (items.length === 0) return c.json({ error: 'Menu item not found' }, 404)
  return c.json(await withModifiers(items))
})

// ----- grocery (packaged, branded foods) -----

// /grocery/search?q=great value chicken breast&limit=25
app.get('/grocery/search', async (c) => {
  const q = (c.req.query('q') ?? '').trim()
  if (!q) return c.json([])
  const rows = await getDb().execute(sql`select * from search_grocery(${q}, ${toLimit(c.req.query('limit'))})`)
  return c.json(Array.from(rows as Iterable<Record<string, unknown>>, fromRaw))
})

// /grocery/upc/078742370538  (barcode scan)
app.get('/grocery/upc/:upc', async (c) => {
  const upc = c.req.param('upc')
  if (!/^\d{6,14}$/.test(upc)) return c.json({ error: 'upc must be 6-14 digits' }, 400)
  const [food] = await getDb()
    .select()
    .from(groceryFoods)
    .where(inArray(groceryFoods.upc, upcCandidates(upc)))
    .limit(1)
  if (!food) return c.json({ error: 'Product not found' }, 404)
  return c.json(clean(food))
})

// ----- generic foods (banana, chicken breast, rice...) -----

// /generic/search?q=banana&limit=25
app.get('/generic/search', async (c) => {
  const q = (c.req.query('q') ?? '').trim()
  if (!q) return c.json([])
  const rows = await getDb().execute(sql`select * from search_generic(${q}, ${toLimit(c.req.query('limit'))})`)
  return c.json(Array.from(rows as Iterable<Record<string, unknown>>, fromRaw))
})

// /generic/1102653 -> the food (per default serving) + every portion with its macros already scaled
app.get('/generic/:fdcId', async (c) => {
  const fdcId = toId(c.req.param('fdcId'))
  if (!fdcId) return c.json({ error: 'fdcId must be a positive integer' }, 400)
  const db = getDb()
  const [food] = await db.select().from(genericFoods).where(eq(genericFoods.fdcId, fdcId))
  if (!food) return c.json({ error: 'Food not found' }, 404)
  const portions = await db
    .select()
    .from(genericPortions)
    .where(eq(genericPortions.fdcId, fdcId))
    .orderBy(desc(genericPortions.isDefault), asc(genericPortions.id))
  const servingGrams = Number(food.servingSize)
  return c.json({
    ...clean(food),
    portions: portions.map((p) => {
      const factor = Number(p.gramWeight) / servingGrams
      return {
        id: p.id,
        description: p.description,
        gramWeight: Number(p.gramWeight),
        isDefault: p.isDefault,
        calories: scale(food.calories, factor, 0),
        proteinG: scale(food.proteinG, factor),
        totalCarbsG: scale(food.totalCarbsG, factor),
        totalFatG: scale(food.totalFatG, factor),
        dietaryFiberG: scale(food.dietaryFiberG, factor),
        sugarsG: scale(food.sugarsG, factor),
        sodiumMg: scale(food.sodiumMg, factor, 0),
      }
    }),
  })
})

if (!process.env.VERCEL) {
  serve({
    fetch: app.fetch,
    port: 3000
  }, (info) => {
    console.log(`Server is running on http://localhost:${info.port}`)
  })
}