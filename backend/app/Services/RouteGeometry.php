<?php

namespace App\Services;

/** Distances on a sphere, in km. Segments follow the shortest great-circle arc. */
class RouteGeometry
{
    private const EARTH_KM = 6371.0088;

    public static function distance(array $a, array $b): float
    {
        $latitude = deg2rad($b['lat'] - $a['lat']);
        $longitude = deg2rad($b['lng'] - $a['lng']);
        $haversine = sin($latitude / 2) ** 2
            + cos(deg2rad($a['lat'])) * cos(deg2rad($b['lat'])) * sin($longitude / 2) ** 2;

        return self::EARTH_KM * 2 * asin(sqrt(min(1, max(0, $haversine))));
    }

    private static function bearing(array $a, array $b): float
    {
        $delta = deg2rad($b['lng'] - $a['lng']);
        $start = deg2rad($a['lat']);
        $end = deg2rad($b['lat']);

        return atan2(sin($delta) * cos($end), cos($start) * sin($end) - sin($start) * cos($end) * cos($delta));
    }

    public static function distanceToSegment(array $point, array $start, array $end): float
    {
        $length = self::distance($start, $end) / self::EARTH_KM;
        $fromStart = self::distance($start, $point) / self::EARTH_KM;
        if ($length < 1e-12) {
            return $fromStart * self::EARTH_KM;
        }
        $angle = self::bearing($start, $point) - self::bearing($start, $end);
        $along = atan2(sin($fromStart) * cos($angle), cos($fromStart));
        if ($along < 0 || $along > $length) {
            return min($fromStart * self::EARTH_KM, self::distance($end, $point));
        }

        return abs(asin(max(-1, min(1, sin($fromStart) * sin($angle))))) * self::EARTH_KM;
    }

    public static function distanceToRoute(array $point, array $points): float
    {
        $nearest = INF;
        for ($index = 1, $count = count($points); $index < $count; $index++) {
            $nearest = min($nearest, self::distanceToSegment($point, $points[$index - 1], $points[$index]));
        }

        return $nearest;
    }

    /** Conservative envelope, including the curvature of long segments and polar/dateline cases. */
    public static function bounds(array $points, float $radiusKm): array
    {
        $longestSegment = 0;
        for ($index = 1, $count = count($points); $index < $count; $index++) {
            $longestSegment = max($longestSegment, self::distance($points[$index - 1], $points[$index]));
        }
        $padding = rad2deg(($radiusKm + $longestSegment / 2) / self::EARTH_KM);
        $south = max(-90, min(array_column($points, 'lat')) - $padding);
        $north = min(90, max(array_column($points, 'lat')) + $padding);
        $longitudePadding = $padding / max(0.000001, cos(deg2rad(max(abs($south), abs($north)))));
        $west = min(array_column($points, 'lng')) - $longitudePadding;
        $east = max(array_column($points, 'lng')) + $longitudePadding;
        if ($west < -180 || $east > 180 || $east - $west > 180) {
            $west = -180;
            $east = 180;
        }

        return [$south, $west, $north, $east];
    }
}
