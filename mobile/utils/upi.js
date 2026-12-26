export function buildUpiUri({ upiId, name = "Native Wallet", amount, description = "Payment" }) {
  const params = new URLSearchParams({
    pa: upiId,
    pn: name,
    cu: "INR",
    tn: description,
  });
  if (amount) params.set("am", String(Number(amount).toFixed(2)));
  return `upi://pay?${params.toString()}`;
}

export function parseUpiQr(value) {
  const uri = String(value || "").trim();
  if (!/^upi:\/\/pay/i.test(uri)) return null;
  try {
    const params = new URL(uri).searchParams;
    const upiId = params.get("pa");
    if (!upiId) return null;
    return {
      upiId,
      name: params.get("pn") || "UPI recipient",
      amount: params.get("am") || "",
      description: params.get("tn") || "",
    };
  } catch {
    return null;
  }
}
