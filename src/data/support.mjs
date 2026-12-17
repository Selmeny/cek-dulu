export const supportOffer = {
  qris: "",
  bank: "",
  accountName: "",
  accountNumber: "",
};

export const supportNotes = [
  {
    month: "Desember 2026",
    cost: "Belum ada tagihan host. Halaman situs ini masih dilayani tanpa biaya host.",
    covered: "Belum ada catatan hadiah pada bulan ini.",
  },
];

export function offerReady(offer = supportOffer) {
  const qris = qrisPath(offer);
  const account = Boolean(offer.bank && offer.accountName && offer.accountNumber);
  return Boolean(qris || account);
}

export function qrisPath(offer = supportOffer) {
  if (typeof offer.qris !== "string" || !offer.qris.startsWith("/")) return "";
  if (offer.qris.startsWith("//")) return "";
  return offer.qris;
}
