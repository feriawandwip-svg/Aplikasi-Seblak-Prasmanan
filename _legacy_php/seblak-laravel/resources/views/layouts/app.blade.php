<!doctype html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>@yield('title', 'Seblak Prasmanan')</title>
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
    <link href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css" rel="stylesheet">
    <style>
        :root { --brand:#ff5722; --brand-dark:#e64a19; --cream:#fff7f2; }
        body { background: linear-gradient(180deg,#fffaf7 0%, var(--cream) 100%); min-height:100vh; }
        .navbar-brand, .text-brand { color: var(--brand) !important; }
        .btn-brand { background: var(--brand); border-color: var(--brand); color:#fff; }
        .btn-brand:hover { background: var(--brand-dark); border-color: var(--brand-dark); color:#fff; }
        .card-soft { border:0; border-radius:1rem; box-shadow:0 10px 30px rgba(62,39,35,.08); }
        .hero-badge { background: rgba(255,87,34,.1); color: var(--brand); }
        .chip { border:1px solid #f3d6c8; border-radius: .75rem; padding:.6rem .8rem; background:#fff; cursor:pointer; }
        .chip.active { background: var(--brand); color:#fff; border-color: var(--brand); }
        .sticky-checkout { position: sticky; bottom: 0; background: rgba(255,255,255,.95); backdrop-filter: blur(6px); }
    </style>
    @stack('head')
</head>
<body>
<nav class="navbar navbar-expand-lg bg-white border-bottom sticky-top">
  <div class="container">
    <a class="navbar-brand fw-bold" href="{{ url('/') }}"><i class="bi bi-fire me-1"></i>Seblak Prasmanan</a>
    <div class="ms-auto">@yield('nav-right')</div>
  </div>
</nav>

<main class="py-4">
  <div class="container">@yield('content')</div>
</main>

<script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
@stack('scripts')
</body>
</html>
