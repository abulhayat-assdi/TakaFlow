import { z } from 'zod';
import { transaction, type Identity } from './db';
import { ApiError } from './ledger';
import { parseAmount } from '../../../packages/shared/src/money';
function config() {
  const store = process.env.SSLCOMMERZ_STORE_ID,
    password = process.env.SSLCOMMERZ_STORE_PASSWORD;
  const site = process.env.PUBLIC_APP_URL,
    api = process.env.PUBLIC_API_URL,
    billing = process.env.SSLCOMMERZ_MODE;
  if (
    !store ||
    !password ||
    !site ||
    !api ||
    !['sandbox', 'live'].includes(billing ?? '')
  )
    throw new ApiError('SERVICE_UNAVAILABLE', 503);
  const appUrl = new URL('/', site);
  const ipn = new URL('/billing/sslcommerz/ipn', api);
  if (appUrl.protocol !== 'https:' || ipn.protocol !== 'https:')
    throw new ApiError('SERVICE_UNAVAILABLE', 503);
  return {
    store,
    password,
    appUrl,
    ipn,
    origin:
      billing === 'live'
        ? 'https://securepay.sslcommerz.com'
        : 'https://sandbox.sslcommerz.com',
  };
}
async function gatewayRequest(url: URL, options?: RequestInit) {
  try {
    const response = await fetch(url, {
      ...options,
      signal: AbortSignal.timeout(12000),
      redirect: 'error',
    });
    if (!response.ok) throw new Error();
    return (await response.json()) as unknown;
  } catch {
    throw new ApiError('SERVICE_UNAVAILABLE', 503);
  }
}
function checkoutUrl(input: string) {
  const url = new URL(input);
  if (
    url.protocol !== 'https:' ||
    !(
      url.hostname === 'sslcommerz.com' ||
      url.hostname.endsWith('.sslcommerz.com')
    ) ||
    url.username ||
    url.password
  )
    throw new ApiError('SERVICE_UNAVAILABLE', 503);
  return url.toString();
}
export async function startCheckout(
  user: Identity,
  key: string,
  customer: { name: string; phone: string; address: string; city: string },
) {
  const cfg = config();
  return transaction('customer', user, async (db) => {
    const order = (
      await db.query('select * from public.takaflow_bill_start($1)', [key])
    ).rows[0];
    if (!order) throw new ApiError('SERVICE_UNAVAILABLE', 503);
    if (order.state === 'paid') return { paid: true };
    if (order.gateway) return { url: checkoutUrl(order.gateway) };
    const minor = BigInt(order.amount);
    const callback = new URL('/billing/sslcommerz/return', cfg.ipn);
    const body = new URLSearchParams({
      store_id: cfg.store,
      store_passwd: cfg.password,
      tran_id: order.reference,
      total_amount: minor / 100n + '.' + String(minor % 100n).padStart(2, '0'),
      currency: 'BDT',
      success_url: callback.href,
      fail_url: callback.href,
      cancel_url: callback.href,
      ipn_url: cfg.ipn.href,
      cus_state: customer.city,
      emi_option: '0',
      num_of_item: '1',
      cus_name: customer.name,
      cus_email: user.email,
      cus_phone: customer.phone,
      cus_add1: customer.address,
      cus_city: customer.city,
      cus_country: 'Bangladesh',
      shipping_method: 'NO',
      product_name: 'TakaFlow Pro 30 days',
      product_category: 'Software',
      product_profile: 'non-physical-goods',
    });
    const session = z
      .object({ status: z.literal('SUCCESS'), GatewayPageURL: z.url() })
      .safeParse(
        await gatewayRequest(new URL('/gwprocess/v4/api.php', cfg.origin), {
          method: 'POST',
          body,
        }),
      );
    if (!session.success) throw new ApiError('SERVICE_UNAVAILABLE', 503);
    const url = checkoutUrl(session.data.GatewayPageURL);
    await db.query('select public.takaflow_bill_gateway($1,$2)', [
      order.order_id,
      url,
    ]);
    return { url };
  });
}
export function returnToApp() {
  const url = config().appUrl;
  url.searchParams.set('screen', 'myPlan');
  return url.href;
}
export async function confirmPayment(validationId: string) {
  const cfg = config();
  const verify = new URL('/validator/api/validationserverAPI.php', cfg.origin);
  verify.search = new URLSearchParams({
    val_id: validationId,
    store_id: cfg.store,
    store_passwd: cfg.password,
    format: 'json',
    v: '1',
  }).toString();
  const receipt = z
    .object({
      status: z.enum(['VALID', 'VALIDATED']),
      tran_id: z.string().regex(/^[a-f0-9]{30}$/),
      amount: z.coerce.string(),
      currency_type: z.literal('BDT'),
      currency_amount: z.coerce.string(),
      currency: z.literal('BDT'),
      risk_level: z.coerce.string().refine((v) => v === '0'),
      val_id: z.string().min(1).max(100),
    })
    .safeParse(await gatewayRequest(verify));
  if (!receipt.success || receipt.data.val_id !== validationId)
    throw new ApiError('INVALID_PAYMENT');
  let paisa: bigint;
  try {
    paisa = parseAmount(receipt.data.amount);
    if (paisa !== parseAmount(receipt.data.currency_amount)) throw new Error();
  } catch {
    throw new ApiError('INVALID_PAYMENT');
  }
  const payment = receipt.data;
  const result = await transaction(
    'billing',
    { id: '', email: '', name: '', aal2: false },
    async (db) =>
      (
        await db.query('select public.takaflow_bill_confirm($1,$2,$3) ok', [
          payment.tran_id,
          paisa.toString(),
          payment.val_id,
        ])
      ).rows[0]?.ok,
  );
  if (!result) throw new ApiError('INVALID_PAYMENT');
}

export function billingEnabled() {
  try {
    config();
    return true;
  } catch {
    return false;
  }
}
