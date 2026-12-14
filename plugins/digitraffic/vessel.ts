import { create, EntitySchema, type Entity } from "@projectqai/proto/device";
import { NavigationMode } from "@projectqai/proto/world";
import { timestampFromMs } from "@bufbuild/protobuf/wkt";

// A ship at anchor reports every 3 minutes, so 10 minutes of silence means it is gone.
export const MAX_AGE_MS = 10 * 60_000;

const KNOTS_TO_MS = 0.514444;

// Fields as documented in https://meri.digitraffic.fi/swagger/
export interface VesselLocation {
	mmsi: number;
	geometry: { coordinates: [longitude: number, latitude: number] };
	properties: {
		sog: number; // knots, 102.3 = not available
		cog: number; // degrees, 360 = not available
		heading: number; // degrees, 511 = not available
		navStat: number;
		posAcc: boolean;
		timestampExternal: number; // ms since epoch
	};
}

export interface VesselMetadata {
	mmsi: number;
	name?: string;
	callSign?: string;
	destination?: string;
	imo?: number;
	// meters from the GNSS antenna to bow, stern, port and starboard
	referencePointA: number;
	referencePointB: number;
	referencePointC: number;
	referencePointD: number;
}

function navigationMode(navStat: number): NavigationMode {
	if ([1, 5, 6].includes(navStat)) return NavigationMode.NavigationModeStationary;
	if ([0, 2, 3, 4, 7, 8].includes(navStat)) return NavigationMode.NavigationModeUnderway;
	return NavigationMode.NavigationModeUnspecified;
}

// Same entity ID, symbol and units as the built-in NMEA integration, so a ship that is also
// heard by a local AIS receiver stays one entity.
export function toEntity(vessel: VesselLocation, meta: VesselMetadata | undefined, tracker: string): Entity {
	const { sog, cog, heading, navStat, posAcc, timestampExternal } = vessel.properties;
	const [longitude, latitude] = vessel.geometry.coordinates;
	const name = meta?.name?.trim() || undefined;
	const destination = meta?.destination?.trim() || undefined;
	const variance = posAcc ? 25 : 2500; // about 5 m with DGPS, 50 m without

	const course = (cog * Math.PI) / 180;
	const speed = sog * KNOTS_TO_MS;
	const hasVelocity = cog >= 0 && cog < 360 && sog >= 0 && sog < 102.3;
	const halfHeading = (heading * Math.PI) / 360;
	const hasHeading = heading >= 0 && heading < 360;
	const hasDimensions = !!meta && meta.referencePointA + meta.referencePointB > 0;

	return create(EntitySchema, {
		id: `mmsi:${vessel.mmsi}`,
		label: name,
		controller: { id: "digitraffic" },
		geo: { latitude, longitude, altitude: 0, covariance: { mxx: variance, myy: variance } },
		symbol: { milStd2525C: "SFSPXM----*****" },
		track: { tracker },
		navigation: { mode: navigationMode(navStat) },
		kinematics: hasVelocity
			? { velocityEnu: { east: speed * Math.sin(course), north: speed * Math.cos(course) } }
			: undefined,
		orientation: hasHeading
			? { orientation: { x: 0, y: 0, z: -Math.sin(halfHeading), w: Math.cos(halfHeading) } }
			: undefined,
		mission: destination ? { destination } : undefined,
		transponder: {
			ais: {
				mmsi: vessel.mmsi,
				imo: meta?.imo || undefined,
				callsign: meta?.callSign?.trim() || undefined,
				vesselName: name,
				...(hasDimensions && {
					dimensionToBowM: meta.referencePointA,
					dimensionToSternM: meta.referencePointB,
					dimensionToPortM: meta.referencePointC,
					dimensionToStarboardM: meta.referencePointD,
				}),
			},
		},
		routing: { channels: [{}] },
		lifetime: {
			fresh: timestampFromMs(timestampExternal),
			until: timestampFromMs(timestampExternal + MAX_AGE_MS),
		},
	});
}
