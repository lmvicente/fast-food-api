import { defineRelations } from "drizzle-orm";
import * as schema from "./schema.js";

export const relations = defineRelations(schema, (r) => ({
	genericPortions: {
		genericFood: r.one.genericFoods({
			from: r.genericPortions.fdcId,
			to: r.genericFoods.fdcId
		}),
	},
	genericFoods: {
		genericPortions: r.many.genericPortions(),
	},
	menuItemModifiers: {
		menuItem: r.one.menuItems({
			from: r.menuItemModifiers.menuItemId,
			to: r.menuItems.id
		}),
	},
	menuItems: {
		restaurant: r.one.restaurants({
			from: r.menuItems.restaurantId,
			to: r.restaurants.id
		}),
		menuItemModifiers: r.many.menuItemModifiers(),
	},
	restaurants: {
		menuItems: r.many.menuItems(),
	},
}))