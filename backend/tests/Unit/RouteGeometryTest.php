<?php

namespace Tests\Unit;

use App\Services\RouteGeometry;
use PHPUnit\Framework\TestCase;

class RouteGeometryTest extends TestCase
{
    public function test_cross_track_distance_checks_the_interior_and_endpoints(): void
    {
        $a = ['lat' => 0, 'lng' => 0];
        $b = ['lat' => 0, 'lng' => 1];
        $this->assertEqualsWithDelta(1.11195, RouteGeometry::distanceToSegment(['lat' => 0.01, 'lng' => 0.5], $a, $b), 0.001);
        $this->assertEqualsWithDelta(11.1195, RouteGeometry::distanceToSegment(['lat' => 0, 'lng' => 1.1], $a, $b), 0.001);
        $this->assertEqualsWithDelta(11.1195, RouteGeometry::distanceToSegment(['lat' => 0.1, 'lng' => 0], $a, $a), 0.001);
        $this->assertEqualsWithDelta(0, RouteGeometry::distanceToSegment(['lat' => 0, 'lng' => 180], ['lat' => 0, 'lng' => 179], ['lat' => 0, 'lng' => -179]), 0.001);
    }
}
