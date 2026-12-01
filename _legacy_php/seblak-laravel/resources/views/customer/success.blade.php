@extends('layouts.app')
@section('title','Pesanan Berhasil — Seblak Prasmanan')
@section('content')
<div class="row justify-content-center"><div class="col-lg-7">
  <div class="card card-soft text-center mb-3"><div class="card-body p-4 p-md-5">
    <div class="display-6 text-success mb-2"><i class="bi bi-check-circle-fill"></i></div>
    <h2 class="fw-bold">Pesanan Berhasil Dibuat</h2>
    <p class="text-secondary">Tunjukkan kode ini ke kasir untuk pembayaran tunai.</p>
    <div class="bg-light rounded-4 p-3 my-3">
      <div class="small text-secondary">Kode Pesanan</div>
      <div class="fs-3 fw-bold text-brand">{{ $pesanan->kode }}</div>
      <div class="fs-4 fw-bold mt-1">{{ rupiah($pesanan->tot_harga) }}</div>
    </div>
    <span class="badge rounded-pill text-bg-warning px-3 py-2 mb-3">Status: {{ $pesanan->status_pembayaran }} / {{ $pesanan->status_pesanan }}</span>
    <div class="d-grid gap-2 d-sm-flex justify-content-sm-center">
      @if($pesanan->status_pembayaran==='pending' && $pesanan->status_pesanan==='baru')
        <a href="{{ route('customer.menu', ['edit'=>$pesanan->kode]) }}" class="btn btn-outline-danger"><i class="bi bi-pencil-square me-1"></i>Edit Pesanan</a>
      @endif
      <a href="{{ route('customer.index') }}" class="btn btn-brand">Pesan Lagi</a>
    </div>
  </div></div>
  <div class="card card-soft"><div class="card-body">
    <h5 class="fw-semibold mb-3">Rincian</h5>
    <ul class="list-group list-group-flush">
      @foreach($pesanan->details as $d)
        <li class="list-group-item d-flex justify-content-between px-0"><span>{{ $d->nama_barang }} <small class="text-secondary">× {{ $d->qty }}</small></span><strong>{{ rupiah($d->subtotal) }}</strong></li>
      @endforeach
    </ul>
    <hr>
    <div class="d-flex justify-content-between"><span>Subtotal</span><span>{{ rupiah($pesanan->harga_subtotal) }}</span></div>
    <div class="d-flex justify-content-between"><span>Kuah</span><span>{{ $pesanan->harga_kuah>0 ? rupiah($pesanan->harga_kuah) : 'Gratis' }}</span></div>
    @if($pesanan->surcharge_level>0)<div class="d-flex justify-content-between"><span>Surcharge Level {{ $pesanan->level }}</span><span>{{ rupiah($pesanan->surcharge_level) }}</span></div>@endif
    <div class="d-flex justify-content-between fs-5 mt-2"><span>Total</span><strong class="text-brand">{{ rupiah($pesanan->tot_harga) }}</strong></div>
  </div></div>
</div></div>
@endsection
