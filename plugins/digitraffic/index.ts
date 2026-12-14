import { attach, push, sleep } from "@projectqai/proto/device";
import { MAX_AGE_MS, toEntity, type VesselLocation, type VesselMetadata } from "./vessel";

const ENTITY_ID = "digitraffic.service";
const API = "https://meri.digitraffic.fi/api/ais/v1";

// Digitraffic allows 60 requests per minute.
const POLL_MS = 10_000;
const METADATA_MS = 5 * 60_000;

const schema = {
	latitude: { type: "number", title: "Latitude", description: "Center of the area", default: 60.16, "ui:order": 0 },
	longitude: { type: "number", title: "Longitude", description: "Center of the area", default: 24.95, "ui:order": 1 },
	radius: { type: "number", title: "Radius (km)", description: "Only show ships within this distance", default: 50, "ui:order": 2 },
} as const;

let inArea = 0;
let published = 0n;
let errors = 0n;

async function get<T>(path: string, signal: AbortSignal): Promise<T> {
	const res = await fetch(`${API}${path}`, { headers: { "Digitraffic-User": "Hydris" }, signal });
	if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
	return res.json();
}

await attach({
	id: ENTITY_ID,
	label: "Digitraffic Ships",
	controller: "digitraffic",
	device: { category: "Feeds" },
	icon: "ship",
	schema,
	config: { latitude: 60.16, longitude: 24.95, radius: 50 },

	run: async (client, config, signal) => {
		const area = `latitude=${config.latitude}&longitude=${config.longitude}&radius=${config.radius}`;
		const lastSeen = new Map<number, number>();
		let metadata = new Map<number, VesselMetadata>();
		let metadataAt = 0;

		while (!signal.aborted) {
			try {
				// names and destinations rarely change
				if (Date.now() - metadataAt > METADATA_MS) {
					const vessels = await get<VesselMetadata[]>("/vessels", signal);
					metadata = new Map(vessels.map((v) => [v.mmsi, v]));
					metadataAt = Date.now();
				}

				const from = Date.now() - MAX_AGE_MS;
				const { features } = await get<{ features: VesselLocation[] }>(`/locations?${area}&from=${from}`, signal);
				const changed = features.filter((v) => lastSeen.get(v.mmsi) !== v.properties.timestampExternal);

				if (changed.length > 0) {
					await push(client, ...changed.map((v) => toEntity(v, metadata.get(v.mmsi), ENTITY_ID)));
				}

				for (const v of changed) lastSeen.set(v.mmsi, v.properties.timestampExternal);
				inArea = features.length;
				published += BigInt(changed.length);
			} catch (err) {
				if (signal.aborted) return;
				// ships already on the map expire on their own if the feed stays down
				errors++;
				console.error("poll failed:", err);
			}

			await sleep(POLL_MS, signal);
		}
	},

	health: () => ({
		1: { label: "ships in area", value: inArea },
		2: { label: "updates published", value: published },
		3: { label: "errors", value: errors },
	}),
});
