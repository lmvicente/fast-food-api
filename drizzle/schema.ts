import { pgTable, bigint, integer, text, numeric, boolean, timestamp, customType, index, foreignKey, primaryKey, unique, check, pgPolicy } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"



export const genericFoods = pgTable.withRLS("generic_foods", {
	id: bigint({ mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
	fdcId: integer("fdc_id").notNull(),
	source: text().notNull(),
	name: text().notNull(),
	category: text(),
	servingText: text("serving_text").notNull(),
	servingSize: numeric("serving_size", { precision: 8, scale: 2 }).notNull(),
	calories: numeric({ precision: 8, scale: 2 }).notNull(),
	totalFatG: numeric("total_fat_g", { precision: 8, scale: 2 }),
	saturatedFatG: numeric("saturated_fat_g", { precision: 8, scale: 2 }),
	transFatG: numeric("trans_fat_g", { precision: 8, scale: 2 }),
	cholesterolMg: numeric("cholesterol_mg", { precision: 8, scale: 2 }),
	sodiumMg: numeric("sodium_mg", { precision: 8, scale: 2 }),
	totalCarbsG: numeric("total_carbs_g", { precision: 8, scale: 2 }),
	dietaryFiberG: numeric("dietary_fiber_g", { precision: 8, scale: 2 }),
	sugarsG: numeric("sugars_g", { precision: 8, scale: 2 }),
	proteinG: numeric("protein_g", { precision: 8, scale: 2 }),
	searchTsv: customType({ dataType: () => 'tsvector' })("search_tsv").generatedAlwaysAs(sql`to_tsvector('english'::regconfig, name)`),
}, (table) => [
	index("generic_foods_search_idx").using("gin", table.searchTsv.asc().nullsLast()),
	unique("generic_foods_fdc_id_key").on(table.fdcId),
	pgPolicy("authenticated can read generic foods", { for: "select", to: ["authenticated"], using: sql`true` }),
check("generic_foods_calories_check", sql`(calories >= (0)::numeric)`),check("generic_foods_cholesterol_mg_check", sql`(cholesterol_mg >= (0)::numeric)`),check("generic_foods_dietary_fiber_g_check", sql`(dietary_fiber_g >= (0)::numeric)`),check("generic_foods_protein_g_check", sql`(protein_g >= (0)::numeric)`),check("generic_foods_saturated_fat_g_check", sql`(saturated_fat_g >= (0)::numeric)`),check("generic_foods_serving_size_check", sql`(serving_size > (0)::numeric)`),check("generic_foods_sodium_mg_check", sql`(sodium_mg >= (0)::numeric)`),check("generic_foods_source_check", sql`(source = ANY (ARRAY['fndds'::text, 'sr_legacy'::text]))`),check("generic_foods_sugars_g_check", sql`(sugars_g >= (0)::numeric)`),check("generic_foods_total_carbs_g_check", sql`(total_carbs_g >= (0)::numeric)`),check("generic_foods_total_fat_g_check", sql`(total_fat_g >= (0)::numeric)`),check("generic_foods_trans_fat_g_check", sql`(trans_fat_g >= (0)::numeric)`),]);

export const genericPortions = pgTable.withRLS("generic_portions", {
	id: bigint({ mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
	fdcId: integer("fdc_id").notNull().references(() => genericFoods.fdcId, { onDelete: "cascade", onUpdate: "cascade" } ),
	description: text().notNull(),
	gramWeight: numeric("gram_weight", { precision: 8, scale: 2 }).notNull(),
	isDefault: boolean("is_default").default(false).notNull(),
}, (table) => [
	index("generic_portions_fdc_id_idx").using("btree", table.fdcId.asc().nullsLast()),
	unique("generic_portions_fdc_id_description_key").on(table.fdcId, table.description),
	pgPolicy("authenticated can read generic portions", { for: "select", to: ["authenticated"], using: sql`true` }),
check("generic_portions_gram_weight_check", sql`(gram_weight > (0)::numeric)`),]);

export const groceryFoods = pgTable.withRLS("grocery_foods", {
	id: bigint({ mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
	fdcId: integer("fdc_id").notNull(),
	upc: text().notNull(),
	name: text().notNull(),
	brand: text(),
	category: text(),
	servingSize: numeric("serving_size", { precision: 8, scale: 2 }),
	servingUnit: text("serving_unit"),
	servingText: text("serving_text"),
	calories: numeric({ precision: 8, scale: 2 }).notNull(),
	totalFatG: numeric("total_fat_g", { precision: 8, scale: 2 }),
	saturatedFatG: numeric("saturated_fat_g", { precision: 8, scale: 2 }),
	transFatG: numeric("trans_fat_g", { precision: 8, scale: 2 }),
	cholesterolMg: numeric("cholesterol_mg", { precision: 8, scale: 2 }),
	sodiumMg: numeric("sodium_mg", { precision: 8, scale: 2 }),
	totalCarbsG: numeric("total_carbs_g", { precision: 8, scale: 2 }),
	dietaryFiberG: numeric("dietary_fiber_g", { precision: 8, scale: 2 }),
	sugarsG: numeric("sugars_g", { precision: 8, scale: 2 }),
	proteinG: numeric("protein_g", { precision: 8, scale: 2 }),
	searchTsv: customType({ dataType: () => 'tsvector' })("search_tsv").generatedAlwaysAs(sql`to_tsvector('english'::regconfig, ((COALESCE(brand, ''::text) || ' '::text) || name))`),
}, (table) => [
	index("grocery_foods_search_idx").using("gin", table.searchTsv.asc().nullsLast()),
	unique("grocery_foods_fdc_id_key").on(table.fdcId),	unique("grocery_foods_upc_key").on(table.upc),
	pgPolicy("authenticated can read grocery foods", { for: "select", to: ["authenticated"], using: sql`true` }),
check("grocery_foods_calories_check", sql`(calories >= (0)::numeric)`),check("grocery_foods_check", sql`((serving_size IS NULL) = (serving_unit IS NULL))`),check("grocery_foods_cholesterol_mg_check", sql`(cholesterol_mg >= (0)::numeric)`),check("grocery_foods_dietary_fiber_g_check", sql`(dietary_fiber_g >= (0)::numeric)`),check("grocery_foods_protein_g_check", sql`(protein_g >= (0)::numeric)`),check("grocery_foods_saturated_fat_g_check", sql`(saturated_fat_g >= (0)::numeric)`),check("grocery_foods_serving_size_check", sql`(serving_size > (0)::numeric)`),check("grocery_foods_serving_unit_check", sql`(serving_unit = ANY (ARRAY['g'::text, 'ml'::text]))`),check("grocery_foods_sodium_mg_check", sql`(sodium_mg >= (0)::numeric)`),check("grocery_foods_sugars_g_check", sql`(sugars_g >= (0)::numeric)`),check("grocery_foods_total_carbs_g_check", sql`(total_carbs_g >= (0)::numeric)`),check("grocery_foods_total_fat_g_check", sql`(total_fat_g >= (0)::numeric)`),check("grocery_foods_trans_fat_g_check", sql`(trans_fat_g >= (0)::numeric)`),]);

export const menuItems = pgTable.withRLS("menu_items", {
	id: bigint({ mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
	restaurantId: bigint("restaurant_id", { mode: 'number' }).notNull().references(() => restaurants.id, { onDelete: "cascade" } ),
	name: text().notNull(),
	variant: text(),
	category: text(),
	servingSize: numeric("serving_size", { precision: 8, scale: 2 }),
	servingUnit: text("serving_unit"),
	calories: numeric({ precision: 8, scale: 2 }),
	caloriesFromFat: numeric("calories_from_fat", { precision: 8, scale: 2 }),
	totalFatG: numeric("total_fat_g", { precision: 8, scale: 2 }),
	saturatedFatG: numeric("saturated_fat_g", { precision: 8, scale: 2 }),
	transFatG: numeric("trans_fat_g", { precision: 8, scale: 2 }),
	cholesterolMg: numeric("cholesterol_mg", { precision: 8, scale: 2 }),
	sodiumMg: numeric("sodium_mg", { precision: 8, scale: 2 }),
	totalCarbsG: numeric("total_carbs_g", { precision: 8, scale: 2 }),
	dietaryFiberG: numeric("dietary_fiber_g", { precision: 8, scale: 2 }),
	sugarsG: numeric("sugars_g", { precision: 8, scale: 2 }),
	proteinG: numeric("protein_g", { precision: 8, scale: 2 }),
	createdAt: timestamp("created_at", { withTimezone: true }).default(sql`now()`).notNull(),
	servingsPerItem: numeric("servings_per_item", { mode: 'number' }).default(1).notNull(),
}, (table) => [
	unique("menu_items_unique_item").on(table.restaurantId, table.name, table.variant).nullsNotDistinct(),
	pgPolicy("authenticated can read menu items", { for: "select", to: ["authenticated"], using: sql`true` }),

	pgPolicy("menu_reader reads menu items", { for: "select", to: ["menu_reader"], using: sql`true` }),
check("menu_items_calories_check", sql`(calories >= (0)::numeric)`),check("menu_items_calories_from_fat_check", sql`(calories_from_fat >= (0)::numeric)`),check("menu_items_cholesterol_mg_check", sql`(cholesterol_mg >= (0)::numeric)`),check("menu_items_dietary_fiber_g_check", sql`(dietary_fiber_g >= (0)::numeric)`),check("menu_items_protein_g_check", sql`(protein_g >= (0)::numeric)`),check("menu_items_saturated_fat_g_check", sql`(saturated_fat_g >= (0)::numeric)`),check("menu_items_serving_pair", sql`((serving_size IS NULL) = (serving_unit IS NULL))`),check("menu_items_serving_unit_check", sql`(serving_unit = ANY (ARRAY['g'::text, 'oz'::text, 'fl_oz'::text, 'ml'::text]))`),check("menu_items_servings_per_item_check", sql`(servings_per_item > (0)::numeric)`),check("menu_items_sodium_mg_check", sql`(sodium_mg >= (0)::numeric)`),check("menu_items_sugars_g_check", sql`(sugars_g >= (0)::numeric)`),check("menu_items_total_carbs_g_check", sql`(total_carbs_g >= (0)::numeric)`),check("menu_items_total_fat_g_check", sql`(total_fat_g >= (0)::numeric)`),check("menu_items_trans_fat_g_check", sql`(trans_fat_g >= (0)::numeric)`),]);

export const menuItemModifiers = pgTable.withRLS("menu_item_modifiers", {
	id: bigint({ mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
	menuItemId: bigint("menu_item_id", { mode: 'number' }).notNull().references(() => menuItems.id, { onDelete: "cascade" } ),
	label: text().notNull(),
	kind: text().notNull(),
	calories: numeric({ precision: 8, scale: 2 }).notNull(),
	proteinG: numeric("protein_g", { precision: 8, scale: 2 }).default('0').notNull(),
	totalCarbsG: numeric("total_carbs_g", { precision: 8, scale: 2 }).default('0').notNull(),
	totalFatG: numeric("total_fat_g", { precision: 8, scale: 2 }).default('0').notNull(),
	dietaryFiberG: numeric("dietary_fiber_g", { precision: 8, scale: 2 }).default('0').notNull(),
	sortOrder: integer("sort_order").default(0).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true }).default(sql`now()`).notNull(),
}, (table) => [
	index("menu_item_modifiers_menu_item_id_idx").using("btree", table.menuItemId.asc().nullsLast()),
	unique("menu_item_modifiers_unique_label").on(table.menuItemId, table.label),
	pgPolicy("authenticated can read menu item modifiers", { for: "select", to: ["authenticated"], using: sql`true` }),
	pgPolicy("menu_reader reads menu item modifiers", { for: "select", to: ["menu_reader"], using: sql`true` }),
check("menu_item_modifiers_kind_check", sql`(kind = ANY (ARRAY['remove'::text, 'add'::text]))`),check("menu_item_modifiers_calories_check", sql`(calories >= (0)::numeric)`),check("menu_item_modifiers_protein_g_check", sql`(protein_g >= (0)::numeric)`),check("menu_item_modifiers_total_carbs_g_check", sql`(total_carbs_g >= (0)::numeric)`),check("menu_item_modifiers_total_fat_g_check", sql`(total_fat_g >= (0)::numeric)`),check("menu_item_modifiers_dietary_fiber_g_check", sql`(dietary_fiber_g >= (0)::numeric)`),]);

export const restaurants = pgTable.withRLS("restaurants", {
	id: bigint({ mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
	slug: text().notNull(),
	name: text().notNull(),
	nutritionUrl: text("nutrition_url"),
	fetchMethod: text("fetch_method").notNull(),
	enabled: boolean().default(true).notNull(),
	lastScrapedAt: timestamp("last_scraped_at", { withTimezone: true }),
	createdAt: timestamp("created_at", { withTimezone: true }).default(sql`now()`).notNull(),
}, (table) => [
	unique("restaurants_slug_key").on(table.slug),
	pgPolicy("authenticated can read restaurants", { for: "select", to: ["authenticated"], using: sql`true` }),

	pgPolicy("menu_reader reads restaurants", { for: "select", to: ["menu_reader"], using: sql`true` }),
check("restaurants_fetch_method_check", sql`(fetch_method = ANY (ARRAY['html'::text, 'pdf'::text, 'pdf_link'::text, 'js'::text]))`),check("restaurants_slug_check", sql`(slug ~ '^[a-z0-9-]+$'::text)`),]);
