# Digitraffic Plugin

Shows live ships around Finland and Estonia, using the open AIS feed from [Digitraffic](https://www.digitraffic.fi/en/marine-traffic/). No API key or receiver needed.

## Run

```bash
bun install
hydris plugin run index.ts --server http://localhost:50051
```

The area defaults to 50 km around Helsinki. Change it in the configuration of **Digitraffic Ships**.

## How it works

- Positions are polled every 10 seconds, names and destinations every 5 minutes. The API allows 60 requests per minute.
- Only ships with a new position are pushed.
- Entities use the same `mmsi:<number>` ID as the built-in NMEA integration, so a ship also heard by a local AIS receiver stays one entity.
- A ship disappears 10 minutes after its last report, also when the feed is down. Failed polls are retried and counted in the metrics.

| AIS | Entity |
|-----|--------|
| position, accuracy | `geo` |
| speed and course over ground | `kinematics.velocityEnu` (m/s) |
| heading | `orientation` |
| navigational status | `navigation.mode` |
| destination | `mission.destination` |
| name, call sign, IMO, dimensions | `transponder.ais` |

Values AIS marks as "not available" are left out.

## Limits

Digitraffic leaves out fishing vessels and class B transponders (most small boats).

## Test

```bash
bun test
```

## License of the data

Source: Fintraffic / digitraffic.fi, license [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
