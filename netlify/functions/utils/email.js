const { Resend } = require('resend');

function getResend() {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error('Missing RESEND_API_KEY');
  return new Resend(key);
}

function getSiteUrl() {
  return process.env.SITE_URL || 'https://creatordrop.netlify.app';
}

const FROM_EMAIL = 'CreatorDrop <notifications@creatordrop.com>';

function baseTemplate(title, content) {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title}</title>
  <style>
    body { margin: 0; padding: 0; background: #f4f4f8; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
    .container { max-width: 560px; margin: 40px auto; background: #fff; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 12px rgba(0,0,0,0.08); }
    .header { background: linear-gradient(135deg, #6c5ce7, #a29bfe); padding: 32px; text-align: center; }
    .header h1 { margin: 0; color: #fff; font-size: 20px; font-weight: 700; }
    .body { padding: 32px; color: #2d3436; line-height: 1.6; }
    .body h2 { margin: 0 0 16px; font-size: 22px; color: #2d3436; }
    .body p { margin: 0 0 16px; font-size: 15px; }
    .btn { display: inline-block; padding: 14px 28px; background: #6c5ce7; color: #fff !important; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 15px; }
    .footer { padding: 24px 32px; text-align: center; font-size: 12px; color: #b2bec3; border-top: 1px solid #f0f0f0; }
    .metric { display: inline-block; background: #f8f7ff; border-radius: 8px; padding: 12px 20px; margin: 4px; text-align: center; }
    .metric .label { font-size: 11px; color: #636e72; text-transform: uppercase; letter-spacing: 0.5px; }
    .metric .value { font-size: 20px; font-weight: 700; color: #6c5ce7; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header"><h1>CreatorDrop</h1></div>
    <div class="body">${content}</div>
    <div class="footer">&copy; CreatorDrop. All rights reserved.</div>
  </div>
</body>
</html>`;
}

async function sendPurchaseEmail({ buyerEmail, productName, creatorName, downloadUrl }) {
  const resend = getResend();
  const html = baseTemplate('Your Download is Ready', `
    <h2>Your download is ready!</h2>
    <p>Thank you for purchasing <strong>${productName}</strong> from <strong>${creatorName}</strong>.</p>
    <p>Click the button below to download your file. This link is valid for 7 days.</p>
    <p style="text-align:center;margin:24px 0;">
      <a href="${downloadUrl}" class="btn">Download Now</a>
    </p>
    <p style="font-size:13px;color:#636e72;">If the button doesn't work, copy and paste this URL into your browser:<br>${downloadUrl}</p>
  `);
  await resend.emails.send({ from: FROM_EMAIL, to: buyerEmail, subject: `Your download is ready — ${productName}`, html });
}

async function sendBundlePurchaseEmail({ buyerEmail, bundleTitle, creatorName, downloads }) {
  const links = downloads.map(d => `<li><strong>${d.productName}</strong>: <a href="${d.downloadUrl}">Download</a></li>`).join('');
  const html = baseTemplate('Your Bundle is Ready', `
    <h2>Your bundle download is ready!</h2>
    <p>Thank you for purchasing <strong>${bundleTitle}</strong> from <strong>${creatorName}</strong>.</p>
    <p>Your downloads:</p>
    <ul>${links}</ul>
    <p style="font-size:13px;color:#636e72;">Links are valid for 7 days.</p>
  `);
  const resend = getResend();
  await resend.emails.send({ from: FROM_EMAIL, to: buyerEmail, subject: `Your bundle is ready — ${bundleTitle}`, html });
}

async function sendSaleNotification({ creatorEmail, productName, netAmount, buyerEmailMasked }) {
  const html = baseTemplate('You Made a Sale!', `
    <h2>You made a sale!</h2>
    <div style="text-align:center;margin:20px 0;">
      <div class="metric"><div class="label">Product</div><div class="value" style="font-size:16px;">${productName}</div></div>
      <div class="metric"><div class="label">You Earned</div><div class="value">$${netAmount}</div></div>
    </div>
    <p>Buyer: <strong>${buyerEmailMasked}</strong></p>
    <p>View your sales in the <a href="${getSiteUrl()}/dashboard">Creator Dashboard</a>.</p>
  `);
  const resend = getResend();
  await resend.emails.send({ from: FROM_EMAIL, to: creatorEmail, subject: `Sale: ${productName} — $${netAmount} earned`, html });
}

async function sendTipNotification({ creatorEmail, tipAmount, tipperEmail }) {
  const html = baseTemplate('You Received a Tip!', `
    <h2>Someone tipped you!</h2>
    <div style="text-align:center;margin:20px 0;">
      <div class="metric"><div class="label">Tip Amount</div><div class="value">$${tipAmount}</div></div>
    </div>
    <p>From: <strong>${tipperEmail}</strong></p>
    <p>Keep creating great content!</p>
  `);
  const resend = getResend();
  await resend.emails.send({ from: FROM_EMAIL, to: creatorEmail, subject: `You received a $${tipAmount} tip!`, html });
}

async function sendSubscriptionEmail({ creatorEmail, event, planName }) {
  const titles = {
    renewed: 'Subscription Renewed',
    failed: 'Subscription Payment Failed',
    canceled: 'Subscription Canceled',
  };
  const messages = {
    renewed: `<h2>Your ${planName} subscription has been renewed.</h2><p>Thank you for being a CreatorDrop Pro creator!</p>`,
    failed: `<h2>Your subscription payment failed.</h2><p>Please update your payment method in your <a href="${getSiteUrl()}/dashboard/settings">account settings</a> to keep your Pro features.</p>`,
    canceled: `<h2>Your subscription has been canceled.</h2><p>Your account has been downgraded to the Free plan. You can re-subscribe anytime from your dashboard.</p>`,
  };
  const html = baseTemplate(titles[event], messages[event]);
  const resend = getResend();
  await resend.emails.send({ from: FROM_EMAIL, to: creatorEmail, subject: `CreatorDrop — ${titles[event]}`, html });
}

async function sendPayoutRequestEmail({ creatorEmail, creatorName, amount, creatorId }) {
  const adminEmail = process.env.ADMIN_EMAIL;
  if (!adminEmail) return;
  const html = baseTemplate('Payout Request', `
    <h2>Payout Request</h2>
    <p><strong>${creatorName}</strong> (${creatorEmail}) has requested a payout.</p>
    <div style="text-align:center;margin:20px 0;">
      <div class="metric"><div class="label">Amount</div><div class="value">$${amount}</div></div>
      <div class="metric"><div class="label">Creator ID</div><div class="value" style="font-size:12px;">${creatorId}</div></div>
    </div>
  `);
  const resend = getResend();
  await resend.emails.send({ from: FROM_EMAIL, to: adminEmail, subject: `Payout Request from ${creatorName} — $${amount}`, html });
}

module.exports = {
  sendPurchaseEmail,
  sendBundlePurchaseEmail,
  sendSaleNotification,
  sendTipNotification,
  sendSubscriptionEmail,
  sendPayoutRequestEmail,
};
