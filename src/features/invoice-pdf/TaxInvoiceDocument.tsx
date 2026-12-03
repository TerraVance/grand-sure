import { Document, Font, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { InvoicePdfData } from "@/features/invoice-pdf/types";
import { formatInrAmount, formatQty } from "@/lib/money";

/** Avoid hyphenation dictionary import issues in Node; wrap whole words only. */
Font.registerHyphenationCallback((word) => [word]);

const GOLD = "#C9A227";
const NAVY = "#163A6B";
const LINE = "#E8E8E8";
const CREAM = "#F7F4EA";
const HEADER_BG = "#F3EAD0";

const styles = StyleSheet.create({
  page: {
    paddingTop: 16,
    paddingBottom: 28,
    paddingHorizontal: 16,
    fontSize: 9,
    fontFamily: "Helvetica",
    color: "#111111",
  },
  borderFrame: {
    borderWidth: 1.5,
    borderColor: GOLD,
    padding: 10,
    minHeight: "100%",
  },
  // —— Fixed header (repeats on every page) ——
  fixedHeader: {
    marginBottom: 8,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#D6C48A",
  },
  brandRow: {
    flexDirection: "row",
    gap: 8,
    flexGrow: 1,
    flexShrink: 1,
    paddingRight: 8,
  },
  logo: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: NAVY,
    borderWidth: 1.5,
    borderColor: GOLD,
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: {
    color: "#FFB400",
    fontSize: 18,
    fontFamily: "Helvetica-Bold",
  },
  coName: {
    fontSize: 14,
    fontFamily: "Helvetica-Bold",
    color: NAVY,
    marginBottom: 2,
  },
  metaLine: {
    fontSize: 8,
    color: "#333333",
    marginTop: 1,
  },
  docBox: {
    alignItems: "flex-end",
  },
  docTitle: {
    backgroundColor: "#ECEFF3",
    color: NAVY,
    fontFamily: "Helvetica-Bold",
    fontSize: 11,
    letterSpacing: 1,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  docSub: {
    marginTop: 4,
    fontSize: 7,
    color: "#555555",
    letterSpacing: 0.4,
  },
  continued: {
    marginTop: 4,
    fontSize: 8,
    color: "#8B1E1E",
    fontFamily: "Helvetica-Bold",
  },
  invBar: {
    flexDirection: "row",
    marginTop: 8,
    marginBottom: 8,
    backgroundColor: CREAM,
    borderWidth: 1,
    borderColor: "#E4D7A8",
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  invBarCol: {
    width: "50%",
  },
  invK: {
    fontSize: 7,
    color: "#666666",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  invV: {
    marginTop: 2,
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
  },
  parties: {
    flexDirection: "row",
    borderWidth: 1,
    borderColor: LINE,
    marginBottom: 8,
  },
  party: {
    width: "50%",
    padding: 7,
  },
  partyRight: {
    borderLeftWidth: 1,
    borderLeftColor: LINE,
  },
  partyH: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: NAVY,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  partyName: {
    fontFamily: "Helvetica-Bold",
    fontSize: 9,
    marginBottom: 2,
  },
  partyLine: {
    fontSize: 8,
    color: "#333333",
    marginTop: 1,
  },
  // —— Table ——
  table: {
    width: "100%",
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: HEADER_BG,
    borderWidth: 1,
    borderColor: "#E0D3A2",
  },
  th: {
    fontSize: 7,
    fontFamily: "Helvetica-Bold",
    color: NAVY,
    textTransform: "uppercase",
    letterSpacing: 0.4,
    paddingVertical: 5,
    paddingHorizontal: 4,
  },
  tr: {
    flexDirection: "row",
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: LINE,
    minHeight: 18,
  },
  td: {
    fontSize: 8,
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  colNo: { width: "6%" },
  colItem: { width: "34%" },
  colQty: { width: "14%" },
  colRate: { width: "15%" },
  colTax: { width: "15%" },
  colTotal: { width: "16%" },
  center: { textAlign: "center" },
  right: { textAlign: "right" },
  bold: { fontFamily: "Helvetica-Bold" },
  pct: { fontSize: 7, color: "#777777", marginTop: 1 },
  subtotalRow: {
    flexDirection: "row",
    backgroundColor: CREAM,
    borderWidth: 1,
    borderColor: "#D6C48A",
    marginBottom: 8,
  },
  // —— Footer totals (last page only, wrap=false) ——
  bottom: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  bottomLeft: {
    width: "55%",
  },
  bottomRight: {
    width: "45%",
  },
  sectionH: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: NAVY,
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  term: {
    fontSize: 8,
    color: "#444444",
    marginBottom: 2,
  },
  bankBlock: {
    marginTop: 10,
  },
  wordsBlock: {
    marginTop: 10,
  },
  wordsValue: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
  },
  summary: {
    borderWidth: 1,
    borderColor: LINE,
    padding: 7,
  },
  sumRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 3,
    fontSize: 8,
  },
  sumTotal: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 4,
    marginBottom: 4,
    paddingVertical: 5,
    paddingHorizontal: 6,
    borderWidth: 1.5,
    borderColor: NAVY,
    backgroundColor: "#F3F6FB",
  },
  sumTotalText: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    color: NAVY,
  },
  sign: {
    marginTop: 14,
    alignItems: "flex-end",
  },
  signFor: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: NAVY,
  },
  signSpace: {
    height: 28,
  },
  signLabel: {
    fontSize: 7,
    color: "#555555",
  },
  // —— Page footer ——
  pageFooter: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#D6C48A",
    paddingTop: 4,
  },
  pageFooterText: {
    fontSize: 7,
    color: "#666666",
  },
});

function money(n: number) {
  return formatInrAmount(n);
}

export function TaxInvoiceDocument({ data }: { data: InvoicePdfData }) {
  return (
    <Document
      title={`Tax Invoice ${data.number}`}
      author={data.seller.name}
      subject={`Tax Invoice ${data.number}`}
      creator="Grand Sure Ops"
    >
      <Page size="A4" style={styles.page} wrap>
        {/* Repeats on every page */}
        <View style={styles.fixedHeader} fixed>
          <View style={styles.topRow}>
            <View style={styles.brandRow}>
              <View style={styles.logo}>
                <Text style={styles.logoText}>G</Text>
              </View>
              <View>
                <Text style={styles.coName}>{data.seller.name}</Text>
                <Text style={styles.metaLine}>
                  Pan No: {data.seller.pan}    GSTIN: {data.seller.gstin}
                </Text>
                <Text style={styles.metaLine}>
                  {data.seller.phone}  ·  {data.seller.email}
                </Text>
                <Text style={styles.metaLine}>{data.seller.address}</Text>
              </View>
            </View>
            <View style={styles.docBox}>
              <Text style={styles.docTitle}>TAX INVOICE</Text>
              <Text style={styles.docSub}>ORIGINAL FOR RECIPIENT</Text>
              <Text
                style={styles.continued}
                render={({ pageNumber }) => (pageNumber > 1 ? "Continued…" : " ")}
              />
            </View>
          </View>

          <View style={styles.invBar}>
            <View style={styles.invBarCol}>
              <Text style={styles.invK}>Invoice No</Text>
              <Text style={styles.invV}>{data.number}</Text>
            </View>
            <View style={styles.invBarCol}>
              <Text style={styles.invK}>Invoice Date</Text>
              <Text style={styles.invV}>{data.date}</Text>
            </View>
          </View>
        </View>

        {/* Bill / Ship — first page content (flows with wrap) */}
        <View style={styles.parties} wrap={false}>
          <View style={styles.party}>
            <Text style={styles.partyH}>Bill To</Text>
            <Text style={styles.partyName}>{data.billTo.name}</Text>
            {data.billTo.address ? <Text style={styles.partyLine}>{data.billTo.address}</Text> : null}
            <Text style={styles.partyLine}>Mobile: {data.billTo.phone}</Text>
            {data.billTo.gstin ? <Text style={styles.partyLine}>GSTIN: {data.billTo.gstin}</Text> : null}
            <Text style={styles.partyLine}>Place of Supply: {data.billTo.placeOfSupply}</Text>
          </View>
          <View style={[styles.party, styles.partyRight]}>
            <Text style={styles.partyH}>Ship To</Text>
            <Text style={styles.partyName}>{data.shipTo.name}</Text>
            {data.shipTo.address ? <Text style={styles.partyLine}>{data.shipTo.address}</Text> : null}
            <Text style={styles.partyLine}>Mobile: {data.shipTo.phone}</Text>
          </View>
        </View>

        {/* Line table — rows wrap across pages; header repeats */}
        <View style={styles.table}>
          <View style={styles.tableHeader} fixed>
            <Text style={[styles.th, styles.colNo, styles.center]}>No</Text>
            <Text style={[styles.th, styles.colItem]}>Items</Text>
            <Text style={[styles.th, styles.colQty, styles.center]}>Qty</Text>
            <Text style={[styles.th, styles.colRate, styles.right]}>Rate</Text>
            <Text style={[styles.th, styles.colTax, styles.right]}>Tax</Text>
            <Text style={[styles.th, styles.colTotal, styles.right]}>Total</Text>
          </View>

          {data.lines.map((line) => (
            <View key={line.no} style={styles.tr} wrap={false}>
              <Text style={[styles.td, styles.colNo, styles.center]}>{line.no}</Text>
              <Text style={[styles.td, styles.colItem, styles.bold]}>{line.description}</Text>
              <Text style={[styles.td, styles.colQty, styles.center]}>
                {formatQty(line.qty)} {line.unit}
              </Text>
              <Text style={[styles.td, styles.colRate, styles.right]}>{money(line.rate)}</Text>
              <View style={[styles.colTax, { paddingVertical: 4, paddingHorizontal: 4 }]}>
                <Text style={[styles.right, { fontSize: 8 }]}>{money(line.tax)}</Text>
                <Text style={[styles.pct, styles.right]}>({line.gstRate}%)</Text>
              </View>
              <Text style={[styles.td, styles.colTotal, styles.right]}>{money(line.total)}</Text>
            </View>
          ))}

          <View style={styles.subtotalRow} wrap={false}>
            <Text style={[styles.td, styles.colNo]} />
            <Text style={[styles.td, styles.colItem, styles.bold, styles.right]}>SUBTOTAL</Text>
            <Text style={[styles.td, styles.colQty, styles.center, styles.bold]}>{formatQty(data.qtySum)}</Text>
            <Text style={[styles.td, styles.colRate]} />
            <Text style={[styles.td, styles.colTax, styles.right, styles.bold]}>{money(data.taxSum)}</Text>
            <Text style={[styles.td, styles.colTotal, styles.right, styles.bold]}>{money(data.lineTotalSum)}</Text>
          </View>
        </View>

        {/* Totals stay together on the last page */}
        <View style={styles.bottom} wrap={false}>
          <View style={styles.bottomLeft}>
            <Text style={styles.sectionH}>Terms and Conditions</Text>
            {data.terms.map((term, i) => (
              <Text key={term} style={styles.term}>
                {i + 1}. {term}
              </Text>
            ))}
            <View style={styles.bankBlock}>
              <Text style={styles.sectionH}>Bank Details</Text>
              <Text style={styles.partyLine}>Name: {data.bank.accountName}</Text>
              <Text style={styles.partyLine}>IFSC: {data.bank.ifsc}</Text>
              <Text style={styles.partyLine}>Account No: {data.bank.accountNo}</Text>
              <Text style={styles.partyLine}>Bank: {data.bank.bankName}</Text>
            </View>
            <View style={styles.wordsBlock}>
              <Text style={styles.sectionH}>Total Amount (in words)</Text>
              <Text style={styles.wordsValue}>{data.amountInWords}</Text>
            </View>
          </View>

          <View style={styles.bottomRight}>
            <View style={styles.summary}>
              <View style={styles.sumRow}>
                <Text>Taxable Amount</Text>
                <Text>₹ {money(data.taxableAmount)}</Text>
              </View>
              {data.taxRows.map((row) => (
                <View key={row.label} style={styles.sumRow}>
                  <Text>{row.label}</Text>
                  <Text>₹ {money(row.amount)}</Text>
                </View>
              ))}
              <View style={styles.sumRow}>
                <Text>Round Off</Text>
                <Text>
                  {data.roundOff === 0
                    ? "₹ 0"
                    : `${data.roundOff > 0 ? "" : "- "}₹ ${money(Math.abs(data.roundOff))}`}
                </Text>
              </View>
              <View style={styles.sumTotal}>
                <Text style={styles.sumTotalText}>Total Amount</Text>
                <Text style={styles.sumTotalText}>₹ {money(data.displayTotal)}</Text>
              </View>
              <View style={styles.sumRow}>
                <Text>Received Amount</Text>
                <Text>₹ {money(data.received)}</Text>
              </View>
              <View style={styles.sumRow}>
                <Text>Balance</Text>
                <Text>₹ {money(data.balance)}</Text>
              </View>
              <View style={styles.sign}>
                <Text style={styles.signFor}>For {data.seller.name}</Text>
                <View style={styles.signSpace} />
                <Text style={styles.signLabel}>Authorised Signatory</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.pageFooter} fixed>
          <Text style={styles.pageFooterText}>{data.seller.name}</Text>
          <Text
            style={styles.pageFooterText}
            render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`}
          />
        </View>
      </Page>
    </Document>
  );
}
