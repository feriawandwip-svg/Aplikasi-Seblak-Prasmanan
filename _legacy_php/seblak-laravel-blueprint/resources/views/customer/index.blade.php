@extends('layouts.app')

@section('title', 'Mulai Pesan — Seblak Prasmanan')

@section('content')
<div class="row justify-content-center">
  <div class="col-lg-6 col-md-8">
    <div class="text-center mb-4">
      <span class="badge hero-badge rounded-pill px-3 py-2 mb-2"><i class="bi bi-stars me-1"></i>Pesan cepat, rasa mantap</span>
      <h1 class="fw-bold mb-1">Selamat Datang</h1>
      <p class="text-secondary mb-0">Pilih bahan seblak favoritmu, bayar tunai di kasir.</p>
    </div>

    <div class="card card-soft">
      <div class="card-body p-4 p-md-5">
        @if($errors->any())
          <div class="alert alert-danger">{{ $errors->first() }}</div>
        @endif

        <form method="POST" action="{{ route('customer.start') }}" id="formMulai">
          @csrf
          <div class="mb-3">
            <label class="form-label fw-semibold">Nama Anda</label>
            <input type="text" name="nama" class="form-control form-control-lg" value="{{ old('nama', $nama ?? '') }}" placeholder="Contoh: Budi" required maxlength="80">
          </div>

          <div class="mb-3">
            <label class="form-label fw-semibold">Tipe Pesanan</label>
            <div class="row g-2">
              <div class="col-6">
                <input type="radio" class="btn-check" name="tipe" id="dinein" value="dine-in" {{ old('tipe', $tipe ?? 'dine-in') === 'dine-in' ? 'checked' : '' }}>
                <label class="btn btn-outline-danger w-100 py-3" for="dinein"><i class="bi bi-shop d-block fs-4 mb-1"></i>Makan di Tempat</label>
              </div>
              <div class="col-6">
                <input type="radio" class="btn-check" name="tipe" id="takeaway" value="takeaway" {{ old('tipe', $tipe ?? '') === 'takeaway' ? 'checked' : '' }}>
                <label class="btn btn-outline-danger w-100 py-3" for="takeaway"><i class="bi bi-bag-check d-block fs-4 mb-1"></i>Takeaway</label>
              </div>
            </div>
          </div>

          <div class="mb-4" id="wrapMeja">
            <label class="form-label fw-semibold">Nomor Meja</label>
            <select name="meja" id="meja" class="form-select form-select-lg">
              <option value="">Pilih nomor meja…</option>
              @foreach($mejaList as $m)
                <option value="{{ $m }}" {{ (string)old('meja', $meja ?? '') === (string)$m ? 'selected' : '' }}>Meja {{ $m }}</option>
              @endforeach
            </select>
          </div>

          <button type="submit" class="btn btn-brand btn-lg w-100">Lanjut Pilih Menu <i class="bi bi-arrow-right ms-1"></i></button>
        </form>
      </div>
    </div>
  </div>
</div>
@endsection

@push('scripts')
<script>
  const dinein = document.getElementById('dinein');
  const takeaway = document.getElementById('takeaway');
  const wrap = document.getElementById('wrapMeja');
  const meja = document.getElementById('meja');
  function sync(){ const tw = takeaway.checked; wrap.style.display = tw ? 'none':'block'; meja.required = !tw; if(tw) meja.value=''; }
  dinein.addEventListener('change', sync); takeaway.addEventListener('change', sync); sync();
</script>
@endpush
