<?php

use App\Http\Controllers\NearbyStationsController;
use Illuminate\Support\Facades\Route;

Route::post('/routes/nearby-stations', NearbyStationsController::class)->middleware('throttle:30,1');
