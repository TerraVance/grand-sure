export type InvoicePdfLine = {
  no: number;
  description: string;
  qty: number;
  unit: string;
  rate: number;
  gstRate: number;
  taxable: number;
  tax: number;
  total: number;
};

export type InvoicePdfTaxRow = {
  label: string;
  amount: number;
};

export type InvoicePdfData = {
  number: string;
  date: string;
  status: string;
  seller: {
    name: string;
    pan: string;
    gstin: string;
    phone: string;
    email: string;
    address: string;
  };
  billTo: {
    name: string;
    address: string;
    phone: string;
    gstin: string;
    placeOfSupply: string;
  };
  shipTo: {
    name: string;
    address: string;
    phone: string;
  };
  lines: InvoicePdfLine[];
  qtySum: number;
  taxSum: number;
  lineTotalSum: number;
  taxableAmount: number;
  taxRows: InvoicePdfTaxRow[];
  roundOff: number;
  displayTotal: number;
  received: number;
  balance: number;
  amountInWords: string;
  bank: {
    accountName: string;
    ifsc: string;
    accountNo: string;
    bankName: string;
  };
  terms: string[];
};
