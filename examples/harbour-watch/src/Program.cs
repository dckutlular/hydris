using Google.Protobuf.WellKnownTypes;
using Grpc.Core;
using Grpc.Net.Client;
using HarbourWatch;
using World;

const string ZoneId = "harbour-watch.zone";

var server = args.FirstOrDefault() ?? "http://localhost:50051";
var harbour = new Harbour("South Harbour Zone", latitude: 60.1640, longitude: 24.9620, radiusM: 700);

using var stop = new CancellationTokenSource();
Console.CancelKeyPress += (_, e) =>
{
    e.Cancel = true;
    stop.Cancel();
};

using var channel = GrpcChannel.ForAddress(server);
var hydris = new WorldService.WorldServiceClient(channel);

while (!stop.IsCancellationRequested)
{
    try
    {
        await Watch(stop.Token);
    }
    catch (RpcException) when (stop.IsCancellationRequested)
    {
        // Ctrl+C
    }
    catch (RpcException e)
    {
        Console.WriteLine($"Lost connection to Hydris ({e.StatusCode}), retrying in 5 s");
    }

    await Task.Delay(TimeSpan.FromSeconds(5), stop.Token).ContinueWith(_ => { });
}

// Hydris saves entities without an end time, so take the zone off the map again
try
{
    await hydris.ExpireEntityAsync(new ExpireEntityRequest { Id = ZoneId });
}
catch (RpcException)
{
    // Hydris is not running
}

async Task Watch(CancellationToken cancel)
{
    await Push(ZoneEntity(), cancel);

    var request = new ListEntitiesRequest
    {
        Filter = new EntityFilter { Component = { Entity.GeoFieldNumber, Entity.TransponderFieldNumber } },
    };
    using var stream = hydris.WatchEntities(request, cancellationToken: cancel);
    Console.WriteLine($"Watching {harbour.Name} on {server}");

    await foreach (var change in stream.ResponseStream.ReadAllAsync(cancel))
    {
        var ship = change.Entity;

        if (change.T is EntityChange.Expired or EntityChange.Unobserved)
            harbour.Forget(ship.Id);

        // aircraft have transponders too
        if (change.T != EntityChange.Updated || ship.Transponder?.Ais is null)
            continue;

        if (harbour.Update(ship.Id, ship.Geo.Latitude, ship.Geo.Longitude))
        {
            var alert = AlertEntity(ship);
            Console.WriteLine($"{DateTime.Now:HH:mm:ss} {alert.Label}");
            await Push(alert, cancel);
        }
    }
}

async Task Push(Entity entity, CancellationToken cancel)
{
    var response = await hydris.PushAsync(new EntityChangeRequest { Changes = { entity } }, cancellationToken: cancel);

    if (!response.Accepted)
        Console.WriteLine($"Hydris rejected {entity.Id}: {response.Debug}");
}

// the circle on the map
Entity ZoneEntity() => new()
{
    Id = ZoneId,
    Label = harbour.Name,
    Controller = new Controller { Id = "harbour-watch" },
    Symbol = new SymbolComponent { MilStd2525C = "SNGPG-----*****" },
    Shape = new GeoShapeComponent
    {
        Geometry = new Geometry
        {
            Planar = new PlanarGeometry
            {
                Circle = new PlanarCircle
                {
                    Center = new PlanarPoint { Latitude = harbour.Latitude, Longitude = harbour.Longitude },
                    RadiusM = harbour.RadiusM,
                },
            },
        },
    },
};

// a detection, so that Hydris lists it under Contact Reports
Entity AlertEntity(Entity ship)
{
    var now = DateTime.UtcNow;

    return new Entity
    {
        Id = $"harbour-watch.alert.{ship.Id}.{new DateTimeOffset(now).ToUnixTimeSeconds()}",
        Label = $"{(ship.HasLabel ? ship.Label : ship.Id)} entered {harbour.Name}",
        Controller = new Controller { Id = "harbour-watch" },
        Geo = new GeoSpatialComponent { Latitude = ship.Geo.Latitude, Longitude = ship.Geo.Longitude },
        Detection = new DetectionComponent { DetectorEntityId = ZoneId, Evidence = { ship.Id } },
        Lifetime = new Lifetime
        {
            From = now.ToTimestamp(),
            Fresh = now.ToTimestamp(),
            Until = now.AddHours(1).ToTimestamp(),
        },
    };
}
