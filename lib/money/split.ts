// Борлуулалтын мөнгөний хуваарилалт — ЦЭВЭР (DB импортгүй), тесттэй.
// Шийдвэр: docs/00-proposal.md §3 (D2 merchant of record, D3 шимтгэл).
// Мөнгө ₮ бүхлээр BigInt-ээр, хагасыг дээш тоймлоно. Хувь basis point-оор (500 = 5%).

const BP = 10_000n;

/** a / b, хагасыг дээш тоймлоно (a ≥ 0, b > 0). */
export function divHalfUp(a: bigint, b: bigint): bigint {
  if (a < 0n || b <= 0n) throw new Error("divHalfUp: сөрөг утга");
  return (2n * a + b) / (2n * b);
}

export interface SplitInput {
  /** Худалдан авагчийн төлөх нийт дүн (НӨАТ орсон), ₮. */
  grossMnt: bigint;
  /** НӨАТ-ын хувь, bp — огноотой тохиргооноос (`store_rates`), кодод ТААХГҮЙ. */
  vatRateBp: number;
  /** Store-ийн шимтгэл, bp — огноотой тохиргооноос. */
  commissionRateBp: number;
  /** Entry НӨАТ төлөгч эсэх (eBarimt-ийг Entry олгоно). */
  entryIsVatPayer: boolean;
  /** Seller НӨАТ төлөгч бол Entry-д НӨАТ-тай нэхэмжилнэ. */
  sellerIsVatPayer: boolean;
}

export interface SplitResult {
  grossMnt: bigint;
  /** Entry-ийн олгох eBarimt дахь НӨАТ. */
  vatMnt: bigint;
  /** НӨАТ-гүй дүн — хуваарийн суурь. */
  netMnt: bigint;
  /** Entry-ийн орлого (IFRS 15 агент). */
  commissionMnt: bigint;
  /** Seller-ийн НӨАТ-гүй хувь. */
  sellerNetMnt: bigint;
  /** Seller-ийн Entry-д нэхэмжлэх НӨАТ (= Entry-ийн авах НӨАТ). */
  sellerVatMnt: bigint;
  /** Seller-т шилжүүлэх нийт. */
  sellerPayoutMnt: bigint;
}

function assertRate(name: string, bp: number) {
  if (!Number.isInteger(bp) || bp < 0 || bp > 10_000) throw new Error(`${name} буруу: ${bp}`);
}

export function splitSale(input: SplitInput): SplitResult {
  const { grossMnt } = input;
  if (grossMnt < 0n) throw new Error("Нийт дүн сөрөг байж болохгүй");
  assertRate("НӨАТ-ын хувь", input.vatRateBp);
  assertRate("Шимтгэлийн хувь", input.commissionRateBp);
  const vat = BigInt(input.vatRateBp);

  const vatMnt = input.entryIsVatPayer ? divHalfUp(grossMnt * vat, BP + vat) : 0n;
  const netMnt = grossMnt - vatMnt;
  const commissionMnt = divHalfUp(netMnt * BigInt(input.commissionRateBp), BP);
  const sellerNetMnt = netMnt - commissionMnt;
  const sellerVatMnt = input.sellerIsVatPayer ? divHalfUp(sellerNetMnt * vat, BP) : 0n;

  return {
    grossMnt,
    vatMnt,
    netMnt,
    commissionMnt,
    sellerNetMnt,
    sellerVatMnt,
    sellerPayoutMnt: sellerNetMnt + sellerVatMnt,
  };
}

/** Entry-ийн НӨАТ-ын дараах цэвэр байр суурь — үргэлж шимтгэлтэй тэнцүү байх ёстой. */
export function entryNetPositionMnt(r: SplitResult): bigint {
  const cashKept = r.grossMnt - r.sellerPayoutMnt;
  const vatPayable = r.vatMnt - r.sellerVatMnt;
  return cashKept - vatPayable;
}
