<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/** Validate in one pass, avoiding Laravel's wildcard expansion for 20 000 vertices. */
class RoutePoints implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        foreach ($value as $index => $point) {
            if (! is_array($point) || count($point) !== 2
                || ! isset($point['lat'], $point['lng'])
                || ! is_numeric($point['lat']) || ! is_numeric($point['lng'])
                || ! is_finite((float) $point['lat']) || ! is_finite((float) $point['lng'])
                || abs((float) $point['lat']) > 90 || abs((float) $point['lng']) > 180) {
                $fail("El punto {$index} de {$attribute} debe contener lat y lng válidos.");

                return;
            }
        }
    }
}
