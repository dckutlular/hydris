namespace HarbourWatch.Tests;

public class HarbourTests
{
    private const double Lat = 60.1640;
    private const double Lon = 24.9620;
    private const double MetresPerDegree = 111_195;

    private readonly Harbour harbour = new("Test", Lat, Lon, radiusM: 700);

    private bool ShipAt(double metresNorth) => harbour.Update("ship", Lat + metresNorth / MetresPerDegree, Lon);

    [Fact]
    public void Alerts_once_when_a_ship_enters()
    {
        Assert.False(ShipAt(2000));
        Assert.True(ShipAt(500));
        Assert.False(ShipAt(300));
    }

    [Fact]
    public void Ignores_ships_already_inside_when_first_seen()
    {
        Assert.False(ShipAt(0));
        Assert.False(ShipAt(100));
    }

    [Fact]
    public void Ignores_jitter_at_the_edge()
    {
        ShipAt(2000);
        Assert.True(ShipAt(690));
        Assert.False(ShipAt(710));
        Assert.False(ShipAt(690));
    }

    [Fact]
    public void Alerts_again_after_the_ship_has_left()
    {
        ShipAt(2000);
        Assert.True(ShipAt(500));
        ShipAt(2000);
        Assert.True(ShipAt(500));
    }

    [Fact]
    public void Scales_longitude_by_latitude()
    {
        // 0.0180 degrees east is 2 km at the equator but only about 1 km in Helsinki
        harbour.Update("ship", Lat, Lon + 0.0180);
        Assert.True(harbour.Update("ship", Lat, Lon + 0.0120));
    }
}
