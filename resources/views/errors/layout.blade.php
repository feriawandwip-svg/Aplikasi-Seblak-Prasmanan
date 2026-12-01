<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>@yield('title') · {{ config('app.name', 'Seblak Prasmanan') }}</title>
    @vite(['resources/css/app.css'])
</head>
<body class="bg-light">
    <main class="container py-5">
        <div class="row justify-content-center">
            <div class="col-md-7 col-lg-5">
                <div class="card card-soft text-center">
                    <div class="card-body p-4 p-md-5">
                        <div class="display-5 mb-2">@yield('icon')</div>
                        <h1 class="fw-bold mb-1">@yield('title')</h1>
                        <p class="text-secondary mb-4">@yield('message')</p>
                        <div class="d-grid gap-2 d-sm-flex justify-content-sm-center">
                            <a href="{{ url('/') }}" class="btn btn-brand">Kembali ke Beranda</a>
                            <a href="javascript:history.back()" class="btn btn-outline-secondary">Halaman Sebelumnya</a>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </main>
</body>
</html>
