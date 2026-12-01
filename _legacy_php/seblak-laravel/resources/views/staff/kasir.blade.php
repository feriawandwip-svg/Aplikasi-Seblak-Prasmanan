@extends('layouts.app')
@section('title','Kasir — Seblak Prasmanan')
@section('nav-right')
  <div class="d-flex gap-2 align-items-center">
    <a href="{{ route('dapur.index') }}" class="btn btn-outline-secondary btn-sm">Dapur</a>
    <a href="{{ route('stok.index') }}" class="btn btn-outline-secondary btn-sm">Stok</a>
    <form method="POST" action="{{ route('staff.logout') }}" class="m-0">@csrf <button class="btn btn-outline-danger btn-sm">Keluar</button></form>
  </div>
@endsection
@section('content')
@if(session('ok'))<div class="alert alert-success">{{ session('ok') }}</div>@endif
@if(session('welcome'))<div class="alert alert-success">{{ session('welcome') }}</div>@endif
<div class="mb-3"><h2 class="fw-bold mb-0">Dashboard Kasir</h2><div class="text-secondary">{{ $staf['nama'] }} · {{ ucfirst($staf['role']) }} @if($staf['role']==='pemilik')(baca saja)@endif · auto-refresh 8s</div></div>
<meta http-equiv="refresh" content="8">
<div class="row g-3 mb-4">
  <div class="col-md-4"><div class="card card-soft h-100"><div class="card-body"><div class="text-secondary small">Omzet Hari Ini</div><div class="fs-4 fw-bold text-brand">{{ rupiah($omzet) }}</div><div class="small text-secondary">{{ $jmlLunas }} pesanan lunas</div></div></div></div>
  <div class="col-md-4"><div class="card card-soft h-100"><div class="card-body"><div class="text-secondary small">Antrean Dapur</div><div class="fs-4 fw-bold">{{ $antrean }}</div><div class="small text-secondary">antre dikerjakan</div></div></div></div>
  <div class="col-md-4"><div class="card card-soft h-100"><div class="card-body"><div class="text-secondary small">Menunggu Bayar</div><div class="fs-4 fw-bold">{{ $pending->count() }}</div><div class="small text-secondary">pesanan pending</div></div></div></div>
</div>
<div class="card card-soft mb-4"><div class="card-body">
  <h5 class="fw-semibold mb-3">Menu Terlaris Hari Ini</h5>
  @forelse($terlaris as $i=>$t)
    <div class="d-flex justify-content-between border-bottom py-2"><span><span class="badge text-bg-danger me-2">{{ $i+1 }}</span>{{ $t->nama_barang }} <span class="text-secondary">× {{ $t->total }}</span></span><strong>{{ rupiah($t->omzet) }}</strong></div>
  @empty <div class="text-secondary">Belum ada transaksi hari ini.</div> @endforelse
</div></div>

@php
function tipeLabel($p){ return $p->tipe==='takeaway'?'Takeaway':'Meja '.$p->no_meja; }
@endphp
<h4 class="fw-bold">Menunggu Pembayaran ({{ $pending->count() }})</h4>
@forelse($pending as $o)
<div class="card card-soft mb-3 border-start border-4 border-warning"><div class="card-body">
  <div class="d-flex justify-content-between"><div><strong class="text-brand">{{ $o->kode }}</strong> <span class="badge text-bg-warning">Belum Bayar</span> <span class="badge text-bg-secondary">{{ $o->status_pesanan }}</span></div><strong>{{ rupiah($o->tot_harga) }}</strong></div>
  <div class="small text-secondary mb-2">{{ $o->nama_pelanggan }} · {{ tipeLabel($o) }} · {{ optional($o->kuah)->nama }} · Level {{ $o->level }} · {{ \Carbon\Carbon::parse($o->dibuat_pada)->format('d/m H:i') }}</div>
  @if($o->catatan)<div class="alert alert-warning py-1 px-2 mb-2 small">Catatan: {{ $o->catatan }}</div>@endif
  <div class="small mb-2">@foreach($o->details as $d)<span class="me-2">{{ $d->nama_barang }} <strong>×{{ $d->qty }}</strong></span>@endforeach</div>
  @if($staf['role']!=='pemilik')
  <div class="d-flex gap-2">
    <form method="POST" action="{{ route('kasir.lunas',$o->id) }}">@csrf <button class="btn btn-brand btn-sm">Konfirmasi Lunas & Setujui</button></form>
    <form method="POST" action="{{ route('kasir.batal',$o->id) }}">@csrf <button class="btn btn-outline-danger btn-sm">Batalkan</button></form>
  </div>
  @endif
</div></div>
@empty <div class="card card-soft mb-4"><div class="card-body text-secondary">Tidak ada pesanan menunggu pembayaran.</div></div> @endforelse

<h4 class="fw-bold mt-4">Sudah Lunas ({{ $lunas->count() }})</h4>
@forelse($lunas as $o)
<div class="card card-soft mb-2"><div class="card-body py-3 d-flex justify-content-between align-items-center"><div><strong>{{ $o->kode }}</strong> <span class="badge text-bg-success">Lunas</span> <span class="badge text-bg-info">{{ $o->status_pesanan }}</span> <div class="small text-secondary">{{ $o->nama_pelanggan }} · {{ tipeLabel($o) }}</div></div><strong>{{ rupiah($o->tot_harga) }}</strong></div></div>
@empty <div class="text-secondary mb-4">Belum ada pembayaran tercatat.</div> @endforelse
@endsection
