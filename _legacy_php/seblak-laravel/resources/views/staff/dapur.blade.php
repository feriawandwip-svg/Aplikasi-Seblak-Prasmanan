@extends('layouts.app')
@section('title','Dapur — Seblak Prasmanan')
@section('nav-right')
  <div class="d-flex gap-2">
    <a href="{{ route('kasir.index') }}" class="btn btn-outline-secondary btn-sm">Kasir</a>
    <form method="POST" action="{{ route('staff.logout') }}" class="m-0">@csrf <button class="btn btn-outline-danger btn-sm">Keluar</button></form>
  </div>
@endsection
@section('content')
@if(session('ok'))<div class="alert alert-success">{{ session('ok') }}</div>@endif
@if(session('welcome'))<div class="alert alert-success">{{ session('welcome') }}</div>@endif
<div class="mb-3"><h2 class="fw-bold mb-0">Kitchen Display</h2><div class="text-secondary">{{ $staf['nama'] }} · {{ ucfirst($staf['role']) }} · auto-refresh 5s</div></div>
<meta http-equiv="refresh" content="5">
<h4 class="fw-bold text-primary">Antre Masak ({{ $orders->count() }})</h4>
@if($orders->isEmpty()) <div class="card card-soft"><div class="card-body text-secondary">Tidak ada pesanan.</div></div>
@else
<div class="row g-3">
@foreach($orders as $o)
  <div class="col-md-6 col-lg-4"><div class="card card-soft h-100 border-start border-4 border-primary"><div class="card-body">
    <div class="d-flex justify-content-between mb-1"><strong class="text-brand fs-5">{{ $o->kode }}</strong><span class="text-secondary small">{{ \Carbon\Carbon::parse($o->dibuat_pada)->format('H:i') }}</span></div>
    <div class="fw-semibold">{{ $o->nama_pelanggan }} · {{ $o->tipe==='takeaway'?'Takeaway':'Meja '.$o->no_meja }}</div>
    <div class="text-secondary small mb-2">{{ optional($o->kuah)->nama }} · Level {{ $o->level }}</div>
    <ul class="list-unstyled mb-2">@foreach($o->details as $d)<li><strong class="text-brand">×{{ $d->qty }}</strong> {{ $d->nama_barang }}</li>@endforeach</ul>
    @if($o->catatan)<div class="alert alert-warning py-1 px-2 small mb-2">Catatan: {{ $o->catatan }}</div>@endif
    @if($staf['role']!=='pemilik')
      <form method="POST" action="{{ route('dapur.selesai',$o->id) }}">@csrf <button class="btn btn-brand w-100">Selesai</button></form>
    @else
      <div class="text-secondary small">Mode baca saja.</div>
    @endif
  </div></div></div>
@endforeach
</div>
@endif
@endsection
