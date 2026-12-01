@extends('layouts.app')
@section('title','Login Staf — Seblak Prasmanan')
@section('content')
<div class="row justify-content-center"><div class="col-md-5 col-lg-4">
  <div class="card card-soft"><div class="card-body p-4">
    <h3 class="fw-bold text-center mb-1">Login Staf</h3>
    <p class="text-secondary text-center mb-4">Kasir / Dapur / Admin</p>
    @if($errors->any())<div class="alert alert-danger">{{ $errors->first() }}</div>@endif
    <form method="POST" action="{{ route('staff.login.post') }}">
      @csrf
      <div class="mb-3"><label class="form-label">Username</label><input name="username" class="form-control" value="{{ old('username') }}" required></div>
      <div class="mb-3"><label class="form-label">Password</label><input type="password" name="password" class="form-control" required></div>
      <button class="btn btn-brand w-100">Masuk</button>
    </form>
  </div></div>
</div></div>
@endsection
