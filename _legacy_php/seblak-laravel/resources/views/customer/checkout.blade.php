@extends('layouts.app')
@section('title','Checkout — Seblak Prasmanan')
@section('nav-right')<a href="{{ route('customer.menu') }}" class="btn btn-outline-secondary btn-sm">← Kembali</a>@endsection

@section('content')
<div class="row justify-content-center"><div class="col-lg-7">
  <h2 class="fw-bold mb-3" id="judul-checkout">Checkout Pesanan</h2>
  <div class="card card-soft mb-3"><div class="card-body">
    <div class="text-secondary mb-2">{{ $nama }} · {{ $tipe === 'takeaway' ? 'Takeaway' : 'Meja '.$meja }}</div>
    <div id="ringkasan"><p class="text-secondary">Memuat keranjang…</p></div>
  </div></div>
  <div class="card card-soft"><div class="card-body">
    <div class="mb-3"><label class="form-label fw-semibold">Catatan (opsional)</label>
      <input type="text" id="catatan" class="form-control" maxlength="255" placeholder="Contoh: jangan pakai bawang"></div>
    <div class="alert alert-warning py-2">Pembayaran dilakukan <strong>tunai di kasir</strong> setelah pesanan dibuat.</div>
    <div class="alert alert-danger d-none" id="pesan-error"></div>
    <button type="button" class="btn btn-brand btn-lg w-100" id="tombol-pesan">Pesan Sekarang</button>
  </div></div>
</div></div>
@endsection

@push('scripts')
<script>
const KUNCI='seblak_cart'; const DATA_LEVEL=@json($levelMap); const csrf='{{ csrf_token() }}';
function rp(n){ return 'Rp'+(Math.round(Number(n)||0)).toLocaleString('id-ID'); }
let cart=null; try{ cart=JSON.parse(localStorage.getItem(KUNCI)||'null'); }catch(e){}
const editKode = cart && cart.editKode ? String(cart.editKode) : '';
const btn = document.getElementById('tombol-pesan'); const err = document.getElementById('pesan-error');
if(editKode){ document.getElementById('judul-checkout').textContent='Ubah Pesanan'; btn.textContent='Simpan Perubahan'; }
if(cart && cart.editCatatan){ document.getElementById('catatan').value=cart.editCatatan; }
const ringkasan=document.getElementById('ringkasan');
if(!cart){ ringkasan.innerHTML='<p class="text-secondary">Keranjang kosong.</p>'; }
else if(!cart.kuahId){ ringkasan.innerHTML='<p class="text-secondary">Kuah belum dipilih.</p>'; }
else {
  let sub=0, html='<ul class="list-group list-group-flush mb-2">';
  for(const id in cart.items){ const it=cart.items[id]; const s=it.harga*it.qty; sub+=s; html+=`<li class="list-group-item d-flex justify-content-between px-0"><span>${it.nama} <small class="text-secondary">× ${it.qty}</small></span><strong>${rp(s)}</strong></li>`; }
  const sur = +(DATA_LEVEL[cart.level]||0); const total=sub + (+cart.kuahHarga||0) + sur;
  html+=`</ul><div class="d-flex justify-content-between"><span>Kuah ${cart.kuahNama}</span><span>${cart.kuahHarga>0?rp(cart.kuahHarga):'Gratis'}</span></div>`;
  if(sur>0) html+=`<div class="d-flex justify-content-between"><span>Surcharge Level ${cart.level}</span><span>${rp(sur)}</span></div>`;
  html+=`<hr><div class="d-flex justify-content-between fs-5"><span>Total</span><strong class="text-brand">${rp(total)}</strong></div>`;
  ringkasan.innerHTML=html;
}
btn.addEventListener('click', async ()=>{
  if(!cart||!cart.kuahId||!Object.keys(cart.items||{}).length){ err.textContent='Keranjang belum lengkap.'; err.classList.remove('d-none'); return; }
  const items = Object.keys(cart.items).map(id=>({id:+id, qty:+cart.items[id].qty}));
  const payload = {items, kuah_id:cart.kuahId, level:cart.level, catatan:document.getElementById('catatan').value.trim()};
  if(editKode) payload.edit_kode = editKode;
  btn.disabled=true; btn.textContent='Mengirim…'; err.classList.add('d-none');
  try{
    const res = await fetch('{{ route('customer.order.store') }}', {method:'POST', headers:{'Content-Type':'application/json','X-CSRF-TOKEN':csrf,'Accept':'application/json'}, body:JSON.stringify(payload)});
    const data = await res.json();
    if(data.ok){ localStorage.removeItem(KUNCI); window.location='{{ url('/sukses') }}/'+encodeURIComponent(data.kode); }
    else { err.textContent=data.message||'Gagal mengirim pesanan.'; err.classList.remove('d-none'); btn.disabled=false; btn.textContent=editKode?'Simpan Perubahan':'Pesan Sekarang'; }
  }catch(e){ err.textContent='Terjadi kesalahan koneksi.'; err.classList.remove('d-none'); btn.disabled=false; btn.textContent=editKode?'Simpan Perubahan':'Pesan Sekarang'; }
});
</script>
@endpush
