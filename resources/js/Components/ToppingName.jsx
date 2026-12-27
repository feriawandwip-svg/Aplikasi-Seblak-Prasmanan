/**
 * Tampilkan nama topping beserta keterangan isi porsi seperti "(5)", "(3)",
 * "(2)" secara jelas dan rapi di seluruh kartu/daftar.
 * Teks yang dihasilkan tetap identik dengan nama asli di database, mis.
 * "Cilok (5)" → "Cilok" + badge "(5)".
 */
export default function ToppingName({ nama, className = '' }) {
  const teks = String(nama ?? '');
  const cocok = teks.match(/^(.*?)(\s*\(\d+\))$/);

  if (!cocok) {
    return <span className={className}>{teks}</span>;
  }

  return (
    <span className={['sb-topping-name', className].filter(Boolean).join(' ')}>
      {cocok[1]} <span className="sb-topping-portion">{cocok[2].trim()}</span>
    </span>
  );
}
