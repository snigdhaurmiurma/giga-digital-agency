/**
 * GIGA DIGITAL AGENCY — CAREER APPLICATION SERVERLESS EMAIL HANDLER
 * Vercel Serverless Function (Node.js)
 *
 * Delivers job applications (including optional CV PDF/DOC attachment) to:
 * info@gigadigitalagency.com
 *
 * Transport fallback chain:
 * 1. Direct Webmail / cPanel SMTP (Nodemailer via SMTP_PASS / EMAIL_PASSWORD)
 * 2. Resend API (via RESEND_API_KEY)
 * 3. Web3Forms API (via WEB3FORMS_KEY)
 * 4. FormSubmit AJAX fallback (formsubmit.co)
 */

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({
      status: 'error',
      message: 'Method Not Allowed. Only POST requests are accepted.'
    });
  }

  try {
    let body = req.body || {};
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch (e) {
        body = {};
      }
    }

    const name = (body.name || '').trim();
    const email = (body.email || '').trim();
    const phone = (body.phone || '').trim();
    const position = (body.position || 'General Application').trim();
    const experience = (body.experience || 'Not Specified').trim();
    const portfolioUrl = (body.portfolioUrl || body.portfolio || '').trim();
    const message = (body.message || body.coverNote || '').trim();
    const cvFileName = (body.cvFileName || '').trim().replace(/[^a-zA-Z0-9._-]/g, '_');
    const cvBase64 = typeof body.cvBase64 === 'string' ? body.cvBase64.trim() : '';

    // Validate required fields
    const errors = {};
    if (!name || name.length < 2) {
      errors.name = 'Please enter your full name (at least 2 characters).';
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !emailRegex.test(email)) {
      errors.email = 'Please enter a valid email address.';
    }
    if (!phone || phone.length < 8) {
      errors.phone = 'Please enter a valid phone or WhatsApp number.';
    }
    if (!position) {
      errors.position = 'Please select the position you are applying for.';
    }
    if (!message || message.length < 10) {
      errors.message = 'Please include a brief introduction or cover note (minimum 10 characters).';
    }

    if (Object.keys(errors).length > 0) {
      return res.status(422).json({
        status: 'validation_error',
        message: 'Please complete all required application fields.',
        errors
      });
    }

    // Parse optional CV attachment (limit ~3.2MB base64)
    let attachment = null;
    if (cvFileName && cvBase64 && cvBase64.length <= 4500000) {
      const cleanBase64 = cvBase64.includes(',') ? cvBase64.split(',').pop() : cvBase64;
      attachment = {
        filename: cvFileName,
        content: cleanBase64
      };
    }

    const referenceId = 'GDA-JOB-' + Date.now().toString().slice(-6);
    const destinationEmail = process.env.CAREER_RECEIVER_EMAIL || process.env.CONTACT_RECEIVER_EMAIL || 'info@gigadigitalagency.com';
    const senderEmail = process.env.EMAIL_FROM || 'Giga Digital Agency Careers <onboarding@resend.dev>';
    const subject = `Job Application [${referenceId}] — ${position} (${name})`;

    let submittedAt = '';
    try {
      submittedAt = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' }) + ' (BST)';
    } catch {
      submittedAt = new Date().toISOString();
    }

    const safeName = escapeHtml(name);
    const safeEmail = escapeHtml(email);
    const safePhone = escapeHtml(phone);
    const safePosition = escapeHtml(position);
    const safeExp = escapeHtml(experience);
    const safePortfolio = escapeHtml(portfolioUrl);
    const safeMessage = escapeHtml(message).replace(/\n/g, '<br>');

    const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(subject)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f4f6f9; margin: 0; padding: 24px; color: #1e293b; }
    .card { max-width: 620px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 4px 16px rgba(0,0,0,0.06); }
    .header { background: #0f172a; padding: 28px 32px; color: #ffffff; border-bottom: 3px solid #2563eb; }
    .logo-text { font-size: 20px; font-weight: 800; letter-spacing: 0.05em; color: #ffffff; text-transform: uppercase; }
    .badge { display: inline-block; background: rgba(37, 99, 235, 0.25); color: #93c5fd; font-size: 12px; font-weight: 700; padding: 4px 10px; border-radius: 9999px; margin-top: 8px; text-transform: uppercase; }
    .content { padding: 32px; }
    .field-row { margin-bottom: 18px; }
    .field-label { font-size: 11px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 4px; }
    .field-value { font-size: 15px; color: #0f172a; font-weight: 600; line-height: 1.5; }
    .msg-box { background: #f8fafc; border-left: 4px solid #2563eb; padding: 16px; border-radius: 0 8px 8px 0; font-size: 14px; line-height: 1.65; color: #334155; margin-top: 6px; }
    .footer { background: #f8fafc; padding: 20px 32px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0; }
    .btn { display: inline-block; background: #2563eb; color: #ffffff !important; text-decoration: none; padding: 10px 20px; border-radius: 6px; font-weight: 700; font-size: 13px; margin-top: 14px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div class="logo-text">GIGA DIGITAL AGENCY — CAREERS</div>
      <div class="badge">Career Application &bull; Ref #${referenceId}</div>
    </div>
    <div class="content">
      <div class="field-row">
        <div class="field-label">Position Applied For</div>
        <div class="field-value" style="color:#2563eb; font-size:17px;">${safePosition}</div>
      </div>
      <div class="field-row">
        <div class="field-label">Applicant Name</div>
        <div class="field-value">${safeName}</div>
      </div>
      <div class="field-row">
        <div class="field-label">Email Address</div>
        <div class="field-value"><a href="mailto:${safeEmail}" style="color:#2563eb;">${safeEmail}</a></div>
      </div>
      <div class="field-row">
        <div class="field-label">Phone / WhatsApp</div>
        <div class="field-value"><a href="tel:${safePhone}" style="color:#2563eb;">${safePhone}</a> &bull; <a href="https://wa.me/${phone.replace(/[^0-9]/g, '')}" style="color:#16a34a;">WhatsApp</a></div>
      </div>
      <div class="field-row">
        <div class="field-label">Years of Experience</div>
        <div class="field-value">${safeExp}</div>
      </div>
      ${portfolioUrl ? `
      <div class="field-row">
        <div class="field-label">Portfolio / GitHub / CV Link</div>
        <div class="field-value"><a href="${safePortfolio}" target="_blank" rel="noopener noreferrer" style="color:#2563eb;">${safePortfolio}</a></div>
      </div>` : ''}
      ${attachment ? `
      <div class="field-row">
        <div class="field-label">Attached Resume / CV</div>
        <div class="field-value">${escapeHtml(attachment.filename)} (Attached)</div>
      </div>` : ''}
      <div class="field-row">
        <div class="field-label">Cover Note / Summary</div>
        <div class="msg-box">${safeMessage}</div>
      </div>
      <div style="margin-top:24px; padding-top:20px; border-top:1px solid #e2e8f0;">
        <a href="mailto:${safeEmail}?subject=Re:%20${encodeURIComponent(subject)}" class="btn">Reply to Applicant</a>
      </div>
    </div>
    <div class="footer">
      Submitted via Giga Digital Agency Careers Portal (${submittedAt})<br>
      Receiving Inbox: ${destinationEmail}
    </div>
  </div>
</body>
</html>
`;

    const textContent = [
      '==================================================',
      'GIGA DIGITAL AGENCY — CAREER APPLICATION',
      `Reference: ${referenceId}`,
      `Position: ${position}`,
      `Submitted: ${submittedAt}`,
      '==================================================',
      '',
      `Applicant Name: ${name}`,
      `Email: ${email}`,
      `Phone / WhatsApp: ${phone}`,
      `Experience: ${experience}`,
      portfolioUrl ? `Portfolio / CV Link: ${portfolioUrl}` : null,
      attachment ? `Attached File: ${attachment.filename}` : null,
      '',
      'Cover Note:',
      message,
      '',
      '--------------------------------------------------',
      `Destination: ${destinationEmail}`
    ].filter((line) => line !== null).join('\n');

    let deliveredVia = 'logged';
    const smtpPass = process.env.SMTP_PASS || process.env.EMAIL_PASSWORD || '';

    // 1. Direct cPanel / Webmail SMTP Transport (Nodemailer)
    if (smtpPass) {
      try {
        const nodemailer = require('nodemailer');
        const transporter = nodemailer.createTransport({
          host: process.env.SMTP_HOST || 'mail.gigadigitalagency.com',
          port: parseInt(process.env.SMTP_PORT || '465', 10),
          secure: (process.env.SMTP_SECURE === 'true' || parseInt(process.env.SMTP_PORT || '465', 10) === 465),
          auth: {
            user: process.env.SMTP_USER || destinationEmail,
            pass: smtpPass
          },
          tls: { rejectUnauthorized: false }
        });

        const mailOpts = {
          from: `"Giga Digital Agency Careers" <${process.env.SMTP_USER || destinationEmail}>`,
          to: destinationEmail,
          replyTo: `"${name}" <${email}>`,
          subject,
          text: textContent,
          html: htmlContent
        };

        if (attachment) {
          mailOpts.attachments = [{
            filename: attachment.filename,
            content: Buffer.from(attachment.content, 'base64')
          }];
        }

        await transporter.sendMail(mailOpts);
        deliveredVia = 'smtp';
      } catch (smtpErr) {
        console.error('Career SMTP dispatch error:', smtpErr);
      }
    }

    // 2. Resend API
    if (process.env.RESEND_API_KEY && deliveredVia !== 'smtp') {
      try {
        const payload = {
          from: senderEmail,
          to: [destinationEmail],
          reply_to: email,
          subject,
          html: htmlContent,
          text: textContent
        };
        if (attachment) {
          payload.attachments = [{
            filename: attachment.filename,
            content: attachment.content
          }];
        }
        const resendRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${process.env.RESEND_API_KEY}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(payload)
        });
        if (resendRes.ok) {
          deliveredVia = 'resend';
        }
      } catch (err) {
        console.error('Career Resend dispatch error:', err);
      }
    }

    // 3. Web3Forms API
    if (process.env.WEB3FORMS_KEY && deliveredVia === 'logged') {
      try {
        const w3Res = await fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify({
            access_key: process.env.WEB3FORMS_KEY,
            subject,
            from_name: name,
            email,
            phone,
            position,
            experience,
            portfolio: portfolioUrl || 'Not provided',
            message
          })
        });
        if (w3Res.ok) {
          deliveredVia = 'web3forms';
        }
      } catch (w3Err) {
        console.error('Career Web3Forms dispatch error:', w3Err);
      }
    }

    // 4. FormSubmit AJAX fallback
    if (deliveredVia === 'logged') {
      try {
        const fsRes = await fetch(`https://formsubmit.co/ajax/${destinationEmail}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'Origin': 'https://giga-digital-agency.vercel.app',
            'Referer': 'https://giga-digital-agency.vercel.app/career'
          },
          body: JSON.stringify({
            _subject: subject,
            _replyto: email,
            _captcha: 'false',
            reference_id: referenceId,
            position_applied: position,
            applicant_name: name,
            applicant_email: email,
            applicant_phone: phone,
            experience,
            portfolio_or_cv_link: portfolioUrl || 'Not provided',
            cover_note: message,
            submitted_at: submittedAt
          })
        });
        if (fsRes.ok) {
          deliveredVia = 'formsubmit';
        }
      } catch (err) {
        console.error('Career FormSubmit dispatch error:', err);
      }
    }

    const mailtoUrl = `mailto:${destinationEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(textContent)}`;
    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(destinationEmail)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(textContent)}`;
    const whatsappUrl = `https://wa.me/8801870699677?text=${encodeURIComponent(`Hello Giga Digital Agency HR, I just applied for "${position}" (Ref #${referenceId}). Name: ${name}, Email: ${email}, Phone: ${phone}${portfolioUrl ? `, Portfolio/CV: ${portfolioUrl}` : ''}.`)}`;

    return res.status(200).json({
      status: 'success',
      reference_id: referenceId,
      delivered_via: deliveredVia,
      message: `Thank you, ${name}! Your application for "${position}" (Ref #${referenceId}) has been sent to ${destinationEmail}. Our hiring team will review your profile and reach out shortly.`,
      mailto_url: mailtoUrl,
      gmail_url: gmailUrl,
      whatsapp_url: whatsappUrl
    });
  } catch (err) {
    console.error('Career API error:', err);
    return res.status(500).json({
      status: 'error',
      message: err.message || 'An unexpected error occurred while submitting your application.'
    });
  }
};
