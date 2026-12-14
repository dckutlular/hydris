# Harbour Watch

A small .NET service that alerts when a ship enters Helsinki's South Harbour. It shows how to read from and write to Hydris over gRPC in C#.

## Run

Needs the [.NET 10 SDK](https://dotnet.microsoft.com/download), and a source of ships such as the [Digitraffic plugin](../../plugins/digitraffic).

```bash
dotnet run --project src
```

It connects to `http://localhost:50051`. Pass another address with `dotnet run --project src -- http://host:port`.

The zone appears as a circle on the map, and alerts are listed in the **Contacts** widget.

## How it works

- The C# client is generated from [`proto/`](../../proto) at build time, so there is no client code to maintain.
- `WatchEntities` streams every entity with a position and a transponder.
- When a ship crosses into the zone, `Push` sends a detection that points to the ship as evidence. It expires after an hour.
- Ships already inside when first seen raise no alert, and a ship has to get 100 m outside the zone before it can raise a new one.
- If Hydris goes away, it reconnects every 5 seconds.

The zone is set at the top of `src/Program.cs`.

## Test

```bash
dotnet test tests
```
