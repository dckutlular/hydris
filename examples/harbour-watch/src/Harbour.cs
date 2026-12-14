namespace HarbourWatch;

/// <summary>A circular zone that remembers which ships are inside it.</summary>
public class Harbour(string name, double latitude, double longitude, double radiusM)
{
    // A ship has to get this far out before it counts as gone, so that GPS jitter
    // at the edge doesn't raise the same alert again and again.
    private const double ExitMarginM = 100;
    private const double EarthRadiusM = 6_371_000;

    private readonly Dictionary<string, bool> insideByShip = [];

    public string Name => name;
    public double Latitude => latitude;
    public double Longitude => longitude;
    public double RadiusM => radiusM;

    /// <summary>
    /// Records a position and returns true if the ship has just entered. A ship that is already
    /// inside when first seen has not entered.
    /// </summary>
    public bool Update(string shipId, double shipLatitude, double shipLongitude)
    {
        var known = insideByShip.TryGetValue(shipId, out var wasInside);
        var limit = wasInside ? radiusM + ExitMarginM : radiusM;
        var isInside = DistanceM(shipLatitude, shipLongitude) <= limit;

        insideByShip[shipId] = isInside;
        return known && !wasInside && isInside;
    }

    public void Forget(string shipId) => insideByShip.Remove(shipId);

    // flat-earth distance, accurate enough for a few kilometres
    private double DistanceM(double lat, double lon)
    {
        var north = double.DegreesToRadians(lat - latitude) * EarthRadiusM;
        var east = double.DegreesToRadians(lon - longitude) * EarthRadiusM * Math.Cos(double.DegreesToRadians(latitude));
        return Math.Sqrt(north * north + east * east);
    }
}
