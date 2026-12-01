@extends('layouts.app')
@section('title','Stok — Seblak Prasmanan')
@section('nav-right')
  <div class="d-flex gap-2">
    <a href="{{ route('kasir.index') }}" class="btn btn-outline-secondary btn-sm">Kasir</a>
    <a href="{{ route('dapur.index') }}" class="btn btn-outline-secondary btn-sm">Dapur</a>
    <form method="POST" action="{{ route('staff.logout') }}" class="m-0">@csrf <button class="btn btn-outline-danger btn-sm">Keluar</button></form>
  </div>
@endsection
@section('content')
<div class="mb-3"><h2 class="fw-bold mb-0">Manajemen Menu & Stok</h2><div class="text-secondary">{{ $staf['nama'] }} · tampilan ringkas (CRUD lengkap dapat dikembangkan dari blueprint ini)</div></div>
@foreach($kategori as $k)
  <h5 class="fw-bold text-brand mt-4">{{ $k->nama }}</h5>
  <div class="card card-soft mb-2"><div class="list-group list-group-flush">
    @forelse($k->menuItems as $m)
      <div class="list-group-item d-flex justify-content-between align-items-center"><div><div class="fw-semibold">{{ $m->nama }}</div><div class="small text-secondary">{{ rupiah($m->harga_satuan) }}</div></div><span class="badge {{ $m->aktif?'text-bg-success':'text-bg-secondary' }}">{{ $m->aktif?'Tersedia':'Habis' }}</span></div>
    @empty <div class="list-group-item text-secondary">Belum ada menu.</div> @endforelse
  </div></div>
@endforeach
<h5 class="fw-bold text-brand mt-4">Kuah</h5>
<div class="card card-soft mb-2"><div class="list-group list-group-flush">@foreach($kuah as $k)<div class="list-group-item d-flex justify-content-between"><span>{{ $k->nama }}</span><span>{{ $k->harga>0?rupiah($k->harga):'Gratis' }} · <span class="badge {{ $k->aktif?'text-bg-success':'text-bg-secondary' }}">{{ $k->aktif?'Aktif':'Nonaktif' }}</span></span></div>@endforeach</div></div>
<h5 class="fw-bold text-brand mt-4">Meja</h5>
<div class="card card-soft"><div class="card-body">@foreach($meja as $m)<span class="badge rounded-pill {{ $m->aktif?'text-bg-success':'text-bg-secondary' }} me-1 mb-1">Meja {{ $m->nomor_meja }}</span>@endforeach</div></div>
@endsection
