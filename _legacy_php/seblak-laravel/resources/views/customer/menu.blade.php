@extends('layouts.app')
@section('title', ($editData ? 'Ubah Pesanan' : 'Pilih Menu') . ' — Seblak Prasmanan')

@section('nav-right')
  @if($editData)
    <a href="{{ route('customer.success', $editData['kode']) }}" class="btn btn-outline-secondary btn-sm">Batal</a>
  @else
    <a href="{{ route('customer.index') }}" class="btn btn-outline-secondary btn-sm">Ubah Data</a>
  @endif
@endsection

@section('content')
<div class="d-flex flex-wrap align-items-center justify-content-between mb-3 gap-2">
  <div>
    <h2 class="fw-bold mb-0">{{ $editData ? 'Ubah Pesanan' : 'Pilih Bahan Seblak' }}</h2>
    <div class="text-secondary">{{ $nama }} · {{ $tipe === 'takeaway' ? 'Takeaway' : 'Meja '.$meja }} @if($editData) · <strong>{{ $editData['kode'] }}</strong>@endif</div>
  </div>
</div>

@if($editInvalid)
  <div class="alert alert-warning">Pesanan tidak dapat diubah (mungkin sudah diproses kasir). Anda dapat membuat pesanan baru.</div>
@elseif($editData)
  <div class="alert alert-info">Mengubah pesanan <strong>{{ $editData['kode'] }}</strong>. Perubahan disimpan saat Anda menekan "Simpan Perubahan".</div>
@endif

<div class="card card-soft mb-3">
  <div class="card-body">
    <h5 class="fw-semibold mb-3">Jenis Kuah</h5>
    <div class="row g-2" id="daftar-kuah">
      @foreach($kuahList as $k)
        <div class="col-6 col-md-4">
          <button type="button" class="chip w-100 text-start" data-kuah-id="{{ $k->id }}">
            <div class="fw-semibold">{{ $k->nama }}</div>
            <small class="text-secondary">{{ $k->harga > 0 ? rupiah($k->harga) : 'Gratis' }}</small>
          </button>
        </div>
      @endforeach
    </div>
    <hr>
    <label for="slider-level" class="form-label fw-semibold mb-1">Tingkat Pedas: <span id="label-level">Level 0</span></label>
    <input type="range" class="form-range" id="slider-level" min="0" max="5" step="1" value="0">
    <div class="d-flex justify-content-between small text-secondary"><span>Level 0</span><span>Level 5</span></div>
  </div>
</div>

@foreach($kategori as $k)
  @php $items = $menuByKategori[$k->id] ?? collect(); @endphp
  @if($items->count())
  <div class="mb-4">
    <h5 class="fw-bold text-brand mb-2">{{ $k->nama }}</h5>
    <div class="row g-2">
      @foreach($items as $m)
      <div class="col-12 col-md-6">
        <div class="card border-0 shadow-sm h-100 {{ !$m->aktif ? 'opacity-75' : '' }}">
          <div class="card-body d-flex justify-content-between align-items-center gap-2 py-2">
            <div>
              <div class="fw-semibold">{{ $m->nama }} @if(!$m->aktif)<span class="badge text-bg-danger ms-1">Habis</span>@endif</div>
              <div class="text-secondary small">{{ rupiah($m->harga_satuan) }}</div>
            </div>
            @if($m->aktif)
            <div class="input-group input-group-sm" style="width:120px">
              <button class="btn btn-outline-secondary minus" type="button" data-mid="{{ $m->id }}">−</button>
              <span class="input-group-text bg-white justify-content-center qty" data-mid="{{ $m->id }}" style="min-width:40px">0</span>
              <button class="btn btn-brand plus" type="button" data-mid="{{ $m->id }}">+</button>
            </div>
            @else
              <span class="small text-danger fw-semibold">Tidak tersedia</span>
            @endif
          </div>
        </div>
      </div>
      @endforeach
    </div>
  </div>
  @endif
@endforeach

<div style="height:90px"></div>
<div class="fixed-bottom sticky-checkout border-top py-2">
  <div class="container d-flex gap-2 align-items-center">
    <button type="button" class="btn btn-light flex-grow-1 text-start" id="tombol-buka">
      <div class="small text-secondary">Keranjang <strong id="jml-item">0</strong> item</div>
      <div class="fw-bold text-brand" id="total-baris">Rp0</div>
    </button>
    <button type="button" class="btn btn-brand btn-lg" id="tombol-checkout">Checkout</button>
  </div>
</div>

<div class="modal fade" id="modalCart" tabindex="-1"><div class="modal-dialog modal-dialog-scrollable modal-dialog-centered"><div class="modal-content">
  <div class="modal-header"><h5 class="modal-title">Rincian Keranjang</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>
  <div class="modal-body" id="isi-keranjang"></div>
  <div class="modal-footer d-flex justify-content-between"><span class="fw-semibold">Total</span><strong id="total-panel">Rp0</strong></div>
  <div class="p-3 pt-0"><button type="button" class="btn btn-brand w-100" id="tombol-checkout-panel">Lanjut ke Checkout</button></div>
</div></div></div>
@endsection

@push('scripts')
<script>
  const DATA_MENU = @json($menuFlat);
  const DATA_KUAH = @json($kuahList->map(fn($k)=>['id'=>$k->id,'nama'=>$k->nama,'harga'=>(float)$k->harga])->values());
  const DATA_LEVEL = @json($levelMap);
  const DATA_LEVEL_NAMA = @json($levelNamaMap);
  const EDIT_KART = @json($editData);
  const KUNCI = 'seblak_cart';
  const state = { items: {}, kuahId:null, kuahNama:'', kuahHarga:0, level:0, editKode:null, editCatatan:'' };

  function rp(n){ return 'Rp' + (Math.round(Number(n)||0)).toLocaleString('id-ID'); }
  function save(){ localStorage.setItem(KUNCI, JSON.stringify(state)); }
  function load(){
    let s = null; try{ s = JSON.parse(localStorage.getItem(KUNCI)||'null'); }catch(e){}
    if (EDIT_KART){ state.editKode=EDIT_KART.kode; state.editCatatan=EDIT_KART.catatan||''; state.kuahId=EDIT_KART.kuahId; state.level=EDIT_KART.level; state.items={};
      for(const id in (EDIT_KART.items||{})){ const m=DATA_MENU[id]; if(m && !m.habis) state.items[id]={id:+id,nama:m.nama,harga:+m.harga,qty:+EDIT_KART.items[id]}; }
    } else if (s && !s.editKode){ Object.assign(state, s); state.editKode=null; state.editCatatan=''; }
    const k = DATA_KUAH.find(x=>x.id==state.kuahId); if(k){ state.kuahNama=k.nama; state.kuahHarga=+k.harga; } else { state.kuahId=null; }
  }
  function totals(){ let sub=0,c=0; for(const id in state.items){ sub += state.items[id].harga*state.items[id].qty; c += state.items[id].qty; }
    const sur = +((DATA_LEVEL||{})[state.level]||0); return {sub, c, sur, total: sub + (+state.kuahHarga||0) + sur}; }
  function render(){ const t=totals(); document.getElementById('jml-item').textContent=t.c; document.getElementById('total-baris').textContent=rp(t.total);
    document.getElementById('total-panel').textContent=rp(t.total); document.getElementById('label-level').textContent='Level '+state.level+(DATA_LEVEL_NAMA[state.level]?(' ('+DATA_LEVEL_NAMA[state.level]+')'):'');
    document.querySelectorAll('.qty').forEach(el=>{ const it=state.items[el.dataset.mid]; el.textContent = it?it.qty:0; });
    document.querySelectorAll('[data-kuah-id]').forEach(b=>b.classList.toggle('active', +b.dataset.kuahId===+state.kuahId));
    document.getElementById('slider-level').value = state.level;
    let html=''; if(!t.c) html='<p class="text-secondary text-center mb-0">Keranjang masih kosong.</p>'; else {
      html='<div class="list-group list-group-flush">'; for(const id in state.items){ const it=state.items[id]; html+=`<div class="list-group-item d-flex justify-content-between"><div><div class="fw-semibold">${it.nama}</div><small class="text-secondary">${rp(it.harga)} × ${it.qty}</small></div><strong>${rp(it.harga*it.qty)}</strong></div>`; }
      html+=`</div><div class="mt-2 small"><div class="d-flex justify-content-between"><span>Kuah ${state.kuahNama||'-'}</span><span>${state.kuahHarga>0?rp(state.kuahHarga):'Gratis'}</span></div>${t.sur>0?`<div class="d-flex justify-content-between"><span>Surcharge Level ${state.level}</span><span>${rp(t.sur)}</span></div>`:''}</div>`;
    }
    document.getElementById('isi-keranjang').innerHTML=html; save(); }
  load();
  document.querySelectorAll('[data-kuah-id]').forEach(b=>b.addEventListener('click',()=>{ const k=DATA_KUAH.find(x=>x.id==+b.dataset.kuahId); if(!k)return; state.kuahId=k.id; state.kuahNama=k.nama; state.kuahHarga=+k.harga; render(); }));
  document.getElementById('slider-level').addEventListener('input',e=>{ state.level=+e.target.value; render(); });
  document.querySelectorAll('.plus').forEach(b=>b.addEventListener('click',()=>{ const m=DATA_MENU[b.dataset.mid]; if(!m||m.habis)return; const it=state.items[b.dataset.mid]||{id:m.id,nama:m.nama,harga:+m.harga,qty:0}; it.qty++; state.items[b.dataset.mid]=it; render(); }));
  document.querySelectorAll('.minus').forEach(b=>b.addEventListener('click',()=>{ const it=state.items[b.dataset.mid]; if(!it)return; it.qty--; if(it.qty<=0) delete state.items[b.dataset.mid]; render(); }));
  const modal = new bootstrap.Modal(document.getElementById('modalCart'));
  document.getElementById('tombol-buka').addEventListener('click',()=>modal.show());
  function goCheckout(){ if(!state.kuahId){ alert('Pilih jenis kuah terlebih dahulu.'); return; } if(!Object.keys(state.items).length){ alert('Pilih minimal satu bahan.'); return; } save(); window.location='{{ route('customer.checkout') }}'; }
  document.getElementById('tombol-checkout').addEventListener('click',goCheckout);
  document.getElementById('tombol-checkout-panel').addEventListener('click',goCheckout);
  render();
</script>
@endpush
