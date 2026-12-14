import { expect, test } from "bun:test";
import { NavigationMode } from "@projectqai/proto/world";
import { timestampMs } from "@bufbuild/protobuf/wkt";
import { MAX_AGE_MS, toEntity, type VesselLocation, type VesselMetadata } from "./vessel";

const at = 1797271301905;

const location = (properties: Partial<VesselLocation["properties"]> = {}): VesselLocation => ({
	mmsi: 230982000,
	geometry: { coordinates: [24.96, 60.16] },
	properties: { sog: 10, cog: 90, heading: 90, navStat: 0, posAcc: true, timestampExternal: at, ...properties },
});

const metadata: VesselMetadata = {
	mmsi: 230982000,
	name: "FINNMAID ",
	callSign: "OJMI",
	destination: "DE TRAVEMUNDE",
	imo: 9319466,
	referencePointA: 27,
	referencePointB: 192,
	referencePointC: 15,
	referencePointD: 16,
};

test("maps a ship under way", () => {
	const e = toEntity(location(), metadata, "tracker");

	expect(e.id).toBe("mmsi:230982000");
	expect(e.label).toBe("FINNMAID");
	expect(e.geo).toMatchObject({ latitude: 60.16, longitude: 24.96 });
	expect(e.kinematics?.velocityEnu?.east).toBeCloseTo(5.144, 3);
	expect(e.kinematics?.velocityEnu?.north).toBeCloseTo(0, 6);
	// heading east is a quarter turn clockwise, so z is negative
	expect(e.orientation?.orientation?.z).toBeCloseTo(-Math.SQRT1_2, 6);
	expect(e.navigation?.mode).toBe(NavigationMode.NavigationModeUnderway);
	expect(e.mission?.destination).toBe("DE TRAVEMUNDE");
	expect(e.transponder?.ais).toMatchObject({ imo: 9319466, dimensionToBowM: 27, dimensionToSternM: 192 });
});

test("leaves out values AIS marks as not available", () => {
	const e = toEntity(location({ sog: 102.3, cog: 360, heading: 511 }), undefined, "tracker");

	expect(e.kinematics).toBeUndefined();
	expect(e.orientation).toBeUndefined();
	expect(e.label).toBeUndefined();
	expect(e.mission).toBeUndefined();
});

test("expires a ship that stops reporting", () => {
	const { lifetime } = toEntity(location(), undefined, "tracker");

	expect(timestampMs(lifetime!.until!)).toBe(at + MAX_AGE_MS);
});
