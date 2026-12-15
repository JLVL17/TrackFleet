<?php

namespace App\Http\Requests;

use App\Rules\RoutePoints;
use Illuminate\Foundation\Http\FormRequest;

class NearbyStationsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'route_id' => ['required_without:route_points', 'prohibits:route_points', 'string', 'max:80'],
            'route_points' => ['bail', 'required_without:route_id', 'array', 'list', 'min:2', 'max:20000', new RoutePoints],
            'radius_km' => ['sometimes', 'numeric', 'min:0.1', 'max:20'],
            'only_diesel' => ['sometimes', 'boolean'],
            'current_position' => ['sometimes', 'array:lat,lng'],
            'current_position.lat' => ['required_with:current_position', 'numeric', 'between:-90,90'],
            'current_position.lng' => ['required_with:current_position', 'numeric', 'between:-180,180'],
        ];
    }
}
