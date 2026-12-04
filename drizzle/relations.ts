import { defineRelations } from "drizzle-orm";
import * as schema from "./schema";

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
	menuItems: {
		restaurant: r.one.restaurants({
			from: r.menuItems.restaurantId,
			to: r.restaurants.id
		}),
	},
	restaurants: {
		menuItems: r.many.menuItems(),
	},
}))