<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class StaffAuth
{
    public function handle(Request $request, Closure $next, ...$roles)
    {
        $staf = session('sbl_staf');
        if (! $staf) {
            return redirect()->route('staff.login');
        }
        if (! empty($roles) && ! in_array($staf['role'], $roles, true)) {
            return redirect()->route($this->defaultRoute($staf['role']));
        }
        $request->attributes->set('staf', $staf);

        return $next($request);
    }

    private function defaultRoute(string $role): string
    {
        return match ($role) {
            'dapur' => 'dapur.index',
            default => 'kasir.index',
        };
    }
}
