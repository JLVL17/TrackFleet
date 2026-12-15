<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('service_stations', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->decimal('latitude', 10, 7);
            $table->decimal('longitude', 11, 7);
            $table->boolean('has_diesel')->default(false);
            $table->boolean('has_gnv')->default(false);
            $table->string('address')->nullable();
            $table->boolean('is_24h')->default(false);
            $table->enum('source', ['manual', 'api'])->default('manual');
            $table->string('external_id')->nullable()->unique();
            $table->timestamp('verified_at')->nullable();
            $table->timestamps();
            $table->index(['latitude', 'longitude']);
            $table->index('has_diesel');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('service_stations');
    }
};
