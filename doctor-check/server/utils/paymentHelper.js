import crypto from 'crypto'

/**
 * Generates a unique, non-duplicable payment ID for completed transactions.
 * Format: PAY-OPD-YYYYMMDD-XXXX (e.g. PAY-OPD-20261109-9B4E)
 */
export const generateUniquePaymentId = (customDate = new Date()) => {
  const y = customDate.getFullYear()
  const m = String(customDate.getMonth() + 1).padStart(2, '0')
  const d = String(customDate.getDate()).padStart(2, '0')
  const randomSuffix = crypto.randomBytes(2).toString('hex').toUpperCase()
  return `PAY-OPD-${y}${m}${d}-${randomSuffix}`
}

/**
 * Generates an official OPD Invoice / Receipt Number.
 * Format: INV-YYYYMMDD-XXXX
 */
export const generateInvoiceNumber = (customDate = new Date()) => {
  const y = customDate.getFullYear()
  const m = String(customDate.getMonth() + 1).padStart(2, '0')
  const d = String(customDate.getDate()).padStart(2, '0')
  const randomSuffix = crypto.randomBytes(2).toString('hex').toUpperCase()
  return `INV-${y}${m}${d}-${randomSuffix}`
}

/**
 * Generates a unique Patient ID.
 * Format: PAT-YYYYMMDD-XXXX or PAT-XXXXXX-XXXX
 */
export const generatePatientId = (customDate = new Date()) => {
  const y = customDate.getFullYear()
  const m = String(customDate.getMonth() + 1).padStart(2, '0')
  const d = String(customDate.getDate()).padStart(2, '0')
  const randomSuffix = crypto.randomBytes(2).toString('hex').toUpperCase()
  return `PAT-${y}${m}${d}-${randomSuffix}`
}

/**
 * Generates an official OPD Visit ID.
 * Format: VIS-YYYYMMDD-XXXX
 */
export const generateVisitId = (customDate = new Date()) => {
  const y = customDate.getFullYear()
  const m = String(customDate.getMonth() + 1).padStart(2, '0')
  const d = String(customDate.getDate()).padStart(2, '0')
  const randomSuffix = crypto.randomBytes(2).toString('hex').toUpperCase()
  return `VIS-${y}${m}${d}-${randomSuffix}`
}

/**
 * Calculate multi-item bill figures with subtotal, discount, GST, finalAmount, and balance.
 */
export const calculateMultiItemBill = ({
  items = [],
  discountType = 'flat',
  discountValue = 0,
  gstRate = 0,
  amountPaid = 0,
}) => {
  // 1. Calculate items with quantity and unit price
  const processedItems = items.map((item) => {
    const qty = Math.max(Number(item.quantity) || 1, 1)
    const unitPrice = Math.max(Number(item.unitPrice) || 0, 0)
    const totalPrice = Math.round(qty * unitPrice * 100) / 100
    return {
      itemType: item.itemType || 'consultation',
      name: item.name || 'Service Charge',
      category: item.category || '',
      quantity: qty,
      unitPrice,
      totalPrice,
      notes: item.notes || '',
    }
  })

  const subtotal = Math.round(processedItems.reduce((acc, curr) => acc + curr.totalPrice, 0) * 100) / 100

  // 2. Discount
  const discVal = Math.max(Number(discountValue) || 0, 0)
  let discountAmount = 0
  if (discountType === 'percentage') {
    discountAmount = Math.round(((subtotal * discVal) / 100) * 100) / 100
  } else {
    discountAmount = Math.min(discVal, subtotal)
  }

  const taxableAmount = Math.max(Math.round((subtotal - discountAmount) * 100) / 100, 0)

  // 3. GST (CGST + SGST)
  const numGstRate = Math.max(Number(gstRate) || 0, 0)
  const totalTax = Math.round(((taxableAmount * numGstRate) / 100) * 100) / 100
  const cgst = Math.round((totalTax / 2) * 100) / 100
  const sgst = Math.round((totalTax - cgst) * 100) / 100

  // 4. Final & Paid
  const finalAmount = Math.round((taxableAmount + totalTax) * 100) / 100
  const numAmountPaid = Math.max(Number(amountPaid) || 0, 0)
  const balanceDue = Math.max(Math.round((finalAmount - numAmountPaid) * 100) / 100, 0)

  let paymentStatus = 'pending'
  if (numAmountPaid >= finalAmount && finalAmount > 0) {
    paymentStatus = 'paid'
  } else if (numAmountPaid > 0 && numAmountPaid < finalAmount) {
    paymentStatus = 'partially-paid'
  }

  return {
    items: processedItems,
    subtotal,
    discount: {
      discountType,
      value: discVal,
      amount: discountAmount,
    },
    taxDetails: {
      gstRate: numGstRate,
      cgst,
      sgst,
      taxAmount: totalTax,
    },
    finalAmount,
    amountPaid: numAmountPaid,
    balanceDue,
    paymentStatus,
  }
}

/**
 * Calculate tax details handling configurable clinic GST rates.
 * Standard OPD healthcare consultations are typically GST-exempt (0%),
 * but diagnostics or non-exempt wellness services can have configurable tax rates.
 */
export const calculateTaxDetails = (subtotal = 0, gstRate = 0, discount = 0) => {
  const numSubtotal = Math.max(Number(subtotal) || 0, 0)
  const numGstRate = Math.max(Number(gstRate) || 0, 0)
  const numDiscount = Math.max(Number(discount) || 0, 0)

  const taxableAmount = Math.max(numSubtotal - numDiscount, 0)
  const totalTax = Math.round(((taxableAmount * numGstRate) / 100) * 100) / 100
  const cgst = Math.round((totalTax / 2) * 100) / 100
  const sgst = Math.round((totalTax - cgst) * 100) / 100
  const finalAmount = Math.round((taxableAmount + totalTax) * 100) / 100

  return {
    subtotal: numSubtotal,
    discount: numDiscount,
    taxableAmount,
    gstRate: numGstRate,
    cgst,
    sgst,
    igst: 0,
    totalTax,
    finalAmount,
  }
}

/**
 * Convert INR currency amount to standard English words for official receipts.
 */
export const amountToWordsINR = (amount) => {
  const num = Math.floor(Math.abs(Number(amount) || 0))
  if (num === 0) return 'Zero Rupees Only'

  const ones = [
    '',
    'One',
    'Two',
    'Three',
    'Four',
    'Five',
    'Six',
    'Seven',
    'Eight',
    'Nine',
    'Ten',
    'Eleven',
    'Twelve',
    'Thirteen',
    'Fourteen',
    'Fifteen',
    'Sixteen',
    'Seventeen',
    'Eighteen',
    'Nineteen',
  ]
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']

  const convertLessThanOneThousand = (n) => {
    let current = ''
    if (n >= 100) {
      current += `${ones[Math.floor(n / 100)]} Hundred `
      n %= 100
    }
    if (n >= 20) {
      current += `${tens[Math.floor(n / 10)]} `
      n %= 10
    }
    if (n > 0) {
      current += `${ones[n]} `
    }
    return current.trim()
  }

  let words = ''
  let remaining = num

  // Crores (10,000,000)
  const crores = Math.floor(remaining / 10000000)
  if (crores > 0) {
    words += `${convertLessThanOneThousand(crores)} Crore `
    remaining %= 10000000
  }

  // Lakhs (100,000)
  const lakhs = Math.floor(remaining / 100000)
  if (lakhs > 0) {
    words += `${convertLessThanOneThousand(lakhs)} Lakh `
    remaining %= 100000
  }

  // Thousands (1,000)
  const thousands = Math.floor(remaining / 1000)
  if (thousands > 0) {
    words += `${convertLessThanOneThousand(thousands)} Thousand `
    remaining %= 1000
  }

  // Hundreds & Remaining
  if (remaining > 0) {
    words += `${convertLessThanOneThousand(remaining)} `
  }

  return `${words.trim()} Rupees Only`
}
