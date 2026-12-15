<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ServiceStation extends Model
{
    protected $fillable = [
        'name', 'latitude', 'longitude', 'has_diesel', 'has_gnv', 'address',
        'is_24h', 'source', 'external_id', 'verified_at',
    ];

    protected function casts(): array
    {
        return [
            'latitude' => 'float',
            'longitude' => 'float',
            'has_diesel' => 'boolean',
            'has_gnv' => 'boolean',
            'is_24h' => 'boolean',
            'verified_at' => 'datetime',
        ];
    }
}
