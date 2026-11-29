import nodemailer from 'nodemailer'
import { mailDelivery, mailIntl, mailPurchase, mailStatus, mailText, normalizeMailLocale } from './mail-copy.js'

let transporter = null

/** SMTP est optionnel : l'API reste fonctionnelle sans configuration. */
export function isSmtpConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.FROM_EMAIL)
}

function getTransporter() {
  if (transporter) return transporter
  const port = Number(process.env.SMTP_PORT) || 587
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth:
      process.env.SMTP_USER || process.env.SMTP_PASS
        ? { user: process.env.SMTP_USER || '', pass: process.env.SMTP_PASS || '' }
        : undefined,
  })
  return transporter
}

/**
 * Envoi tolérant aux pannes : journalise et renvoie false, sans jamais faire
 * échouer la requête HTTP qui a déclenché l'e-mail.
 */
export async function sendMail({ to, subject, text, html }) {
  if (!isSmtpConfigured()) {
    console.warn('[mailer] SMTP non configuré : e-mail ignoré', { to, subject })
    return false
  }
  if (!to) {
    console.warn('[mailer] destinataire manquant : e-mail ignoré', { subject })
    return false
  }
  try {
    await getTransporter().sendMail({
      from: {
        name: process.env.FROM_NAME || 'AUTO GL SRLS',
        address: process.env.FROM_EMAIL,
      },
      to,
      subject,
      text,
      html,
    })
    return true
  } catch (error) {
    console.error('[mailer] échec de l\'envoi', { to, subject, message: error?.message })
    return false
  }
}

export function leadsRecipient() {
  return process.env.LEADS_EMAIL || process.env.FROM_EMAIL || ''
}

/** Destinataire interne des notifications de commande. */
export function orderRecipient() {
  return leadsRecipient()
}

function localeOf(order) {
  return normalizeMailLocale(order?.locale)
}

function formatEuro(value, locale) {
  return new Intl.NumberFormat(mailIntl(locale), {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0)
}

function appLink(path, locale) {
  const base = String(process.env.APP_URL || '').replace(/\/$/, '')
  const localized = locale === 'it' ? path : `/${locale}${path === '/' ? '' : path}`
  return base ? `${base}${localized}` : localized
}

/* Mise en page des e-mails : HTML de tableaux et CSS inline, compatibles clients mail. */
const mailColors = {
  ink: '#15191c',
  amber: '#a84e22',
  muted: '#6b6f72',
  border: '#e3ddd3',
  paper: '#f5f2ec',
  soft: '#f8ede4',
  white: '#ffffff',
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[char])
}

function safeHref(value) {
  const raw = String(value ?? '').trim()
  return /^(https?:\/\/|\/)/i.test(raw) ? escapeHtml(raw) : ''
}

function labelOf(t, key) {
  return t(key, { value: '' }).replace(/[:：]\s*$/, '').trim()
}

function emailRow(label, value, { strong = false, mono = false, last = false } = {}) {
  const border = last ? '' : `border-bottom:1px solid ${mailColors.border};`
  const valueStyle = [
    `padding:11px 0;${border}vertical-align:top;`,
    `color:${strong ? mailColors.amber : mailColors.ink};`,
    `font-size:${strong ? 21 : mono ? 13 : 14}px;`,
    `font-weight:${strong ? 700 : 600};`,
    mono ? 'font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;word-break:break-all;' : '',
  ].join('')
  return [
    '<tr>',
    `<td style="padding:11px 0;${border}vertical-align:top;color:${mailColors.muted};font-size:12px;line-height:1.5;">${escapeHtml(label)}</td>`,
    `<td align="right" style="${valueStyle}line-height:1.5;">${escapeHtml(value)}</td>`,
    '</tr>',
  ].join('')
}

function emailRows(items) {
  return items
    .map(([label, value, options = {}], index) => emailRow(label, value, { ...options, last: index === items.length - 1 }))
    .join('')
}

function emailHeader() {
  return [
    `<tr><td style="padding:26px 32px 22px;border-bottom:1px solid ${mailColors.border};">`,
    `<p style="margin:0;font-family:Arial,sans-serif;font-size:16px;font-weight:700;letter-spacing:0.14em;color:${mailColors.ink};">`,
    `<span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${mailColors.amber};margin-right:10px;"></span>AUTO GL SRLS</p>`,
    `<p style="margin:8px 0 0;font-family:Arial,sans-serif;font-size:12px;color:${mailColors.muted};">`,
    `<a href="mailto:contatto@autoglsrls.com" style="color:${mailColors.muted};text-decoration:none;">contatto@autoglsrls.com</a></p>`,
    '</td></tr>',
  ].join('')
}

function emailHero({ eyebrow, title, paragraphs = [], status = '' }) {
  return [
    '<tr><td style="padding:34px 32px 18px;">',
    `<p style="margin:0 0 12px;font-family:Arial,sans-serif;font-size:11px;font-weight:700;letter-spacing:0.18em;text-transform:uppercase;color:${mailColors.amber};">${escapeHtml(eyebrow)}</p>`,
    `<h1 style="margin:0;font-family:'Space Grotesk',Arial,sans-serif;font-size:30px;line-height:1.22;color:${mailColors.ink};font-weight:700;">${escapeHtml(title)}</h1>`,
    ...paragraphs.map((text) => `<p style="margin:16px 0 0;font-family:Arial,sans-serif;font-size:15px;line-height:1.7;color:${mailColors.ink};">${escapeHtml(text)}</p>`),
    status
      ? `<p style="margin:18px 0 0;"><span style="display:inline-block;padding:7px 13px;border-radius:999px;background:${mailColors.soft};color:${mailColors.amber};font-family:Arial,sans-serif;font-size:12px;font-weight:700;">${escapeHtml(status)}</span></p>`
      : '',
    '</td></tr>',
  ].join('')
}

function emailCard({ heading, items }) {
  return [
    '<tr><td style="padding:0 32px 22px;">',
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${mailColors.white};border:1px solid ${mailColors.border};border-radius:16px;">`,
    `<tr><td style="padding:22px 24px 10px;"><p style="margin:0;font-family:'Space Grotesk',Arial,sans-serif;font-size:17px;font-weight:700;color:${mailColors.ink};">${escapeHtml(heading)}</p></td></tr>`,
    `<tr><td style="padding:0 24px 14px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${emailRows(items)}</table></td></tr>`,
    '</table>',
    '</td></tr>',
  ].join('')
}

function emailCallout(text) {
  return [
    '<tr><td style="padding:0 32px 22px;">',
    `<div style="padding:14px 16px;background:${mailColors.soft};border-left:3px solid ${mailColors.amber};border-radius:0 10px 10px 0;font-family:Arial,sans-serif;font-size:13px;line-height:1.6;color:${mailColors.ink};">${escapeHtml(text)}</div>`,
    '</td></tr>',
  ].join('')
}

function emailBankPanel({ heading, items, note }) {
  return [
    '<tr><td style="padding:0 32px 22px;">',
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${mailColors.soft};border:1px solid ${mailColors.border};border-radius:16px;">`,
    `<tr><td style="padding:20px 22px 14px;"><p style="margin:0;font-family:'Space Grotesk',Arial,sans-serif;font-size:16px;font-weight:700;color:${mailColors.ink};">${escapeHtml(heading)}</p></td></tr>`,
    `<tr><td style="padding:0 22px 10px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${emailRows(items)}</table></td></tr>`,
    `<tr><td style="padding:2px 22px 18px;"><p style="margin:0;font-family:Arial,sans-serif;font-size:12px;line-height:1.6;color:${mailColors.muted};">${escapeHtml(note)}</p></td></tr>`,
    '</table>',
    '</td></tr>',
  ].join('')
}

function emailCta({ label, href }) {
  const url = safeHref(href)
  if (!url) return ''
  return [
    '<tr><td style="padding:6px 32px 0;">',
    `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="${mailColors.amber}" style="border-radius:10px;">`,
    `<a href="${url}" style="display:inline-block;padding:14px 22px;font-family:Arial,sans-serif;font-size:14px;font-weight:700;color:${mailColors.white};text-decoration:none;">${escapeHtml(label)} &nbsp;→</a>`,
    '</td></tr></table>',
    `<p style="margin:12px 0 0;font-family:Arial,sans-serif;font-size:12px;line-height:1.6;color:${mailColors.muted};word-break:break-all;"><a href="${url}" style="color:${mailColors.muted};text-decoration:underline;">${url}</a></p>`,
    '</td></tr>',
  ].join('')
}

function emailQuestion(text) {
  return `<tr><td style="padding:20px 32px 8px;"><p style="margin:0;font-family:Arial,sans-serif;font-size:13px;line-height:1.7;color:${mailColors.muted};">${escapeHtml(text)}</p></td></tr>`
}

function emailFooter({ sentTo }) {
  return [
    `<tr><td style="padding:24px 32px 30px;border-top:1px solid ${mailColors.border};background:${mailColors.soft};">`,
    `<p style="margin:0 0 6px;font-family:Arial,sans-serif;font-size:13px;font-weight:700;color:${mailColors.ink};">AUTO GL SRLS</p>`,
    `<p style="margin:0;font-family:Arial,sans-serif;font-size:12px;line-height:1.7;color:${mailColors.muted};">${escapeHtml(sentTo)}<br>`,
    `<a href="mailto:contatto@autoglsrls.com" style="color:${mailColors.amber};text-decoration:none;">contatto@autoglsrls.com</a></p>`,
    '</td></tr>',
  ].join('')
}

function mailShell({ locale, title, preheader, body }) {
  return [
    '<!doctype html>',
    `<html lang="${normalizeMailLocale(locale)}">`,
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    `<title>${escapeHtml(title)}</title>`,
    '</head>',
    `<body style="margin:0;padding:0;background:${mailColors.paper};color:${mailColors.ink};">`,
    `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(preheader)}</div>`,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${mailColors.paper};"><tr><td align="center" style="padding:24px 12px;">`,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background:${mailColors.white};border:1px solid ${mailColors.border};border-radius:18px;">`,
    body.join(''),
    '</table>',
    '</td></tr></table>',
    '</body>',
    '</html>',
  ].join('')
}

function orderCustomerHtml(order, { statusChanged = false, note } = {}) {
  const locale = localeOf(order)
  const t = (key, vars) => mailText(locale, key, vars)
  const due = Number(order.amountDue ?? order.totalPrice)
  const status = mailStatus(locale, order.status)
  const title = statusChanged ? t('statusTitle') : t('createdTitle')
  const intro = statusChanged
    ? t('statusChanged', { order: order.orderNumber, status })
    : t('created', { order: order.orderNumber })
  const items = [
    [t('orderLabel'), order.orderNumber],
    [t('vehicleLabel'), vehicleLabel(order, locale)],
    [t('priceLabel'), formatEuro(order.totalPrice, locale)],
    ...(Number(order.discountAmount) > 0 ? [[t('discountLabel'), `-${formatEuro(order.discountAmount, locale)}`]] : []),
    [t('dueLabel'), formatEuro(due, locale), { strong: true }],
    [t('paymentLabel'), paymentLabel(order, locale)],
    [mailDelivery(locale, order.deliveryType), deliveryLabel(order, locale)],
  ]

  const body = [
    emailHeader(),
    emailHero({
      eyebrow: `${t('orderLabel')} ${order.orderNumber}`,
      title,
      paragraphs: [intro],
      status: statusChanged ? `${t('statusLabel')} · ${status}` : '',
    }),
    emailCard({ heading: t('summaryHeading'), items }),
  ]

  if (note) body.push(emailCallout(t('teamNote', { note })))

  if (!statusChanged && order.paymentIban) {
    body.push(emailBankPanel({
      heading: t('bankHeading'),
      items: [
        ...(order.paymentBeneficiary ? [[labelOf(t, 'beneficiary'), order.paymentBeneficiary]] : []),
        [labelOf(t, 'iban'), order.paymentIban, { mono: true }],
        ...(order.paymentBic ? [[labelOf(t, 'bic'), order.paymentBic, { mono: true }]] : []),
        [labelOf(t, 'reference'), order.orderNumber, { mono: true }],
      ],
      note: t('bankNote'),
    }))
  }

  body.push(
    emailCta({
      label: t('trackingCta'),
      href: appLink(`/suivi/${encodeURIComponent(order.orderNumber)}`, locale),
    }),
    emailQuestion(t('question')),
    emailFooter({ sentTo: t('sentTo', { email: order.customerEmail }) }),
  )

  return mailShell({
    locale,
    title: statusChanged
      ? t('subjectStatus', { order: order.orderNumber, status })
      : t('subjectCreated', { order: order.orderNumber }),
    preheader: statusChanged
      ? `${t('orderLabel')} ${order.orderNumber} · ${status}`
      : `${t('summaryHeading')} · ${formatEuro(due, locale)}`,
    body,
  })
}

function vehicleLabel(order, locale) {
  const item = Array.isArray(order.items) ? order.items[0] : null
  return [item?.name, item?.version].filter(Boolean).join(' · ') || mailText(locale, 'vehicleFallback')
}

function paymentLabel(order, locale) {
  const due = Number(order.amountDue ?? order.totalPrice)
  const rate = (amount) => {
    const base = Number(order.totalPrice)
    return base > 0 ? Math.round((Number(amount) / base) * 100) : 0
  }
  if (Number(order.monthlyAmount) > 0 && Number(order.monthlyDuration) > 0) {
    return mailText(locale, 'paymentMonthly', {
      down: formatEuro(order.depositAmount, locale),
      rate: rate(order.depositAmount),
      months: order.monthlyDuration,
      amount: formatEuro(order.monthlyAmount, locale),
    })
  }
  if (Number(order.depositAmount) > 0) {
    const balance = Number(order.balanceAmount ?? due - Number(order.depositAmount))
    return mailText(locale, 'paymentDeposit', {
      amount: formatEuro(order.depositAmount, locale),
      rate: rate(order.depositAmount),
      balance: formatEuro(balance, locale),
    })
  }
  if (Number(order.discountAmount) > 0) {
    return mailText(locale, 'paymentFullDiscount', {
      amount: formatEuro(due, locale),
      rate: rate(order.discountAmount),
    })
  }
  return mailText(locale, 'paymentFull', { amount: formatEuro(due, locale) })
}

function deliveryLabel(order, locale) {
  if (order.deliveryType !== 'LIVRAISON') return mailText(locale, 'deliveryPickup')
  return mailText(locale, 'deliveryAddress', {
    address: order.address,
    zip: order.postalCode,
    city: order.city,
    country: order.country,
  })
}

/** E-mail envoyé au client, à la création ou lors d'un changement de statut. */
export function orderCustomerMail(order, { statusChanged = false, note } = {}) {
  const locale = localeOf(order)
  const t = (key, vars) => mailText(locale, key, vars)
  const due = Number(order.amountDue ?? order.totalPrice)
  const lines = [
    t('hello', { name: order.customerName }),
    '',
    statusChanged
      ? t('statusChanged', { order: order.orderNumber, status: mailStatus(locale, order.status) })
      : t('created', { order: order.orderNumber }),
    '',
    t('vehicle', { value: vehicleLabel(order, locale) }),
    t('vehiclePrice', { value: formatEuro(order.totalPrice, locale) }),
    ...(Number(order.discountAmount) > 0 ? [t('discount', { value: formatEuro(order.discountAmount, locale) })] : []),
    t('amountDue', { value: formatEuro(due, locale) }),
    t('payment', { value: paymentLabel(order, locale) }),
    deliveryLabel(order, locale),
  ]

  if (note) lines.push('', t('teamNote', { note }))

  if (!statusChanged && order.paymentIban) {
    lines.push('', t('bankHeading'))
    if (order.paymentBeneficiary) lines.push(t('beneficiary', { value: order.paymentBeneficiary }))
    lines.push(t('iban', { value: order.paymentIban }))
    if (order.paymentBic) lines.push(t('bic', { value: order.paymentBic }))
    lines.push(t('reference', { value: order.orderNumber }))
  }

  lines.push(
    '',
    t('tracking', { link: appLink(`/suivi/${encodeURIComponent(order.orderNumber)}`, locale) }),
    '',
    t('question'),
    '',
    t('team'),
  )

  return {
    to: order.customerEmail,
    subject: statusChanged
      ? t('subjectStatus', { order: order.orderNumber, status: mailStatus(locale, order.status) })
      : t('subjectCreated', { order: order.orderNumber }),
    text: lines.join('\n'),
    html: orderCustomerHtml(order, { statusChanged, note }),
  }
}

/** E-mail interne envoyé à l'équipe dès qu'une commande est créée. */
export function orderAdminMail(order) {
  const locale = localeOf(order)
  const t = (key, vars) => mailText(locale, key, vars)
  const due = Number(order.amountDue ?? order.totalPrice)
  const lines = [
    t('adminIntro'),
    '',
    t('adminNumber', { value: order.orderNumber }),
    t('adminDate', { value: order.createdAt || '' }),
    t('adminStatus', { value: mailStatus(locale, order.status) }),
    '',
    t('adminCustomer'),
    t('adminName', { value: order.customerName }),
    t('adminEmail', { value: order.customerEmail }),
    t('adminPhone', { value: order.customerPhone || t('notProvided') }),
    t('adminAddress', { value: `${order.address}, ${order.postalCode} ${order.city}, ${order.country}` }),
    '',
    t('adminVehicle'),
    vehicleLabel(order, locale),
    t('vehiclePrice', { value: formatEuro(order.totalPrice, locale) }),
    ...(Number(order.discountAmount) > 0 ? [t('discount', { value: formatEuro(order.discountAmount, locale) })] : []),
    t('amountDue', { value: formatEuro(due, locale) }),
    t('payment', { value: paymentLabel(order, locale) }),
    t('adminPurchase', {
      purchase: mailPurchase(locale, order.purchaseType),
      delivery: mailDelivery(locale, order.deliveryType),
    }),
  ]

  if (order.notes) lines.push('', t('adminNotes', { value: order.notes }))

  lines.push(
    '',
    t('adminLink', { link: appLink('/admin/commandes', locale) }),
    t('customerLink', { link: appLink(`/suivi/${encodeURIComponent(order.orderNumber)}`, locale) }),
  )

  return {
    to: orderRecipient(),
    subject: t('subjectAdmin', { order: order.orderNumber }),
    text: lines.join('\n'),
  }
}

export async function sendOrderNotification(order, options = {}) {
  return sendMail(orderCustomerMail(order, options))
}

/** Les deux envois de la création de commande, sans jamais la faire échouer. */
export async function sendNewOrderMails(order) {
  const [customer, admin] = await Promise.all([
    sendOrderNotification(order),
    sendMail(orderAdminMail(order)),
  ])
  return { customer, admin }
}

export async function sendLeadMail(lead) {
  const locale = normalizeMailLocale(lead?.locale)
  return sendMail({
    to: leadsRecipient(),
    subject: mailText(locale, 'leadSubject', { name: lead.name }),
    text: [
      mailText(locale, 'leadName', { value: lead.name }),
      mailText(locale, 'leadEmail', { value: lead.email }),
      mailText(locale, 'leadPhone', { value: lead.phone || mailText(locale, 'notProvided') }),
      '',
      lead.message,
    ].join('\n'),
  })
}

/** Notification d'alerte envoyée au client, en texte et en HTML. */
export function alertNotificationMail({ to, name, car, locale }) {
  const currentLocale = normalizeMailLocale(locale)
  const t = (key, vars) => mailText(currentLocale, key, vars)
  const link = appLink(`/vehicule/${encodeURIComponent(car.id)}`, currentLocale)
  const vehicle = [car.name, car.version].filter(Boolean).join(' · ')
  const body = t('alertBody', {
    name: car.name,
    version: car.version,
    price: formatEuro(car.price, currentLocale),
  })

  return {
    to,
    subject: t('alertSubject'),
    text: [
      name ? t('hello', { name }) : t('helloAnonymous'),
      '',
      body,
      t('alertLink', { link }),
      '',
      t('team'),
    ].join('\n'),
    html: mailShell({
      locale: currentLocale,
      title: t('alertTitle'),
      preheader: `${t('alertEyebrow')} · ${vehicle}`,
      body: [
        emailHeader(),
        emailHero({
          eyebrow: t('alertEyebrow'),
          title: t('alertTitle'),
          paragraphs: [
            name ? t('hello', { name }) : t('helloAnonymous'),
            body,
          ],
        }),
        emailCard({
          heading: t('vehicleLabel'),
          items: [
            [t('vehicleLabel'), vehicle],
            [t('priceLabel'), formatEuro(car.price, currentLocale), { strong: true }],
          ],
        }),
        emailCta({ label: t('alertCta'), href: link }),
        emailQuestion(t('question')),
        emailFooter({ sentTo: t('sentTo', { email: to }) }),
      ],
    }),
  }
}

export async function sendAlertNotification(payload) {
  return sendMail(alertNotificationMail(payload))
}
