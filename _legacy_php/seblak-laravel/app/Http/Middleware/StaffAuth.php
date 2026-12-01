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
            $map = ['kasir' => 'kasir.index', 'dapur' => 'dapur.index', 'admin' => 'kasir.index', 'pemilik' => 'kasir.index'];

            return redirect()->route($map[$staf['role']] ?? 'staff.login');
        }
        $request->attributes->set('staf', $staf);

        return $next($request);
    }
}
