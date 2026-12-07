const express = require('express');
const { supabase } = require('../config/supabase');
const { authenticateFirebaseToken } = require('../middleware/auth');

const router = express.Router();

const VALID_STATUSES = ['Draft', 'Test prepared', 'Test sent', 'Replied', 'Closed'];

function mapDraftRow(row) {
  return {
    founderId: row.founder_id,
    subject: row.subject,
    body: row.body,
    status: row.status,
    notes: row.notes || '',
    gmailMessageId: row.gmail_message_id || null,
    gmailThreadId: row.gmail_thread_id || null,
    updatedAt: row.updated_at,
  };
}

router.use(authenticateFirebaseToken);

// List all outreach drafts / tracking records for the authenticated user
router.get('/', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('outreach_drafts')
      .select('*')
      .eq('user_id', req.user.uid)
      .order('updated_at', { ascending: false });

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    return res.json({ drafts: (data || []).map(mapDraftRow) });
  } catch (err) {
    console.error('Error fetching outreach drafts:', err);
    return res.status(500).json({ error: 'Failed to load outreach drafts' });
  }
});

// Check Gmail threads for replies and update status to 'Replied'
router.post('/sync-replies', async (req, res) => {
  const gmailAccessToken = String(req.body.gmailAccessToken ?? '').trim();

  if (!gmailAccessToken) {
    return res.status(401).json({
      error: 'Gmail permission is required to check replies. Please authorize Gmail.',
      code: 'GMAIL_AUTH_REQUIRED',
    });
  }

  try {
    const { data: rows, error } = await supabase
      .from('outreach_drafts')
      .select('*')
      .eq('user_id', req.user.uid)
      .not('gmail_thread_id', 'is', null)
      .in('status', ['Test sent', 'Test prepared']);

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    const targets = rows || [];
    let updatedCount = 0;
    const updatedDrafts = [];

    for (const row of targets) {
      const threadRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/threads/${encodeURIComponent(
          row.gmail_thread_id
        )}?format=metadata&metadataHeaders=From`,
        {
          headers: {
            Authorization: `Bearer ${gmailAccessToken}`,
          },
        }
      );

      if (threadRes.status === 401 || threadRes.status === 403) {
        const errData = await threadRes.json().catch(() => ({}));
        return res.status(401).json({
          error:
            errData?.error?.message ||
            'Gmail read permission expired or not granted. Please reconnect Gmail.',
          code: 'GMAIL_AUTH_REQUIRED',
        });
      }

      if (!threadRes.ok) {
        continue;
      }

      const threadData = await threadRes.json();
      const messages = Array.isArray(threadData.messages) ? threadData.messages : [];
      const hasReply = messages.length > 1;

      if (hasReply) {
        const latestMsg = messages[messages.length - 1];
        const snippet = latestMsg?.snippet ? String(latestMsg.snippet).slice(0, 140) : '';
        const nextNotes = row.notes
          ? row.notes
          : snippet
            ? `Reply received: ${snippet}`
            : 'Reply detected in Gmail thread.';

        const { data: saved, error: updateError } = await supabase
          .from('outreach_drafts')
          .update({
            status: 'Replied',
            notes: nextNotes,
            updated_at: new Date().toISOString(),
          })
          .eq('id', row.id)
          .eq('user_id', req.user.uid)
          .select()
          .single();

        if (!updateError && saved) {
          updatedCount += 1;
          updatedDrafts.push(mapDraftRow(saved));
        }
      }
    }

    return res.json({
      checked: targets.length,
      updated: updatedCount,
      updatedDrafts,
    });
  } catch (err) {
    console.error('Error syncing Gmail replies:', err);
    return res.status(500).json({ error: 'Failed to check Gmail replies' });
  }
});

// Upsert an outreach draft or update its status/notes
router.put('/:founderId', async (req, res) => {
  const { founderId } = req.params;
  const status = VALID_STATUSES.includes(req.body.status) ? req.body.status : 'Draft';

  const payload = {
    user_id: req.user.uid,
    founder_id: founderId,
    subject: String(req.body.subject ?? '').slice(0, 300),
    body: String(req.body.body ?? '').slice(0, 10000),
    status,
    notes: String(req.body.notes ?? '').slice(0, 2000),
    updated_at: new Date().toISOString(),
  };

  try {
    const { data, error } = await supabase
      .from('outreach_drafts')
      .upsert(payload, { onConflict: 'user_id,founder_id' })
      .select()
      .single();

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    return res.json({ draft: mapDraftRow(data) });
  } catch (err) {
    console.error('Error saving outreach draft:', err);
    return res.status(500).json({ error: 'Failed to save outreach draft' });
  }
});

// Send an outreach email automatically via Gmail API on the user's behalf
router.post('/:founderId/send', async (req, res) => {
  const { founderId } = req.params;
  const subject = String(req.body.subject ?? '').trim().slice(0, 300);
  const body = String(req.body.body ?? '').trim().slice(0, 10000);
  const notes = String(req.body.notes ?? '').slice(0, 2000);
  const gmailAccessToken = String(req.body.gmailAccessToken ?? '').trim();
  const recipientEmail = String(req.body.recipientEmail ?? req.user.email ?? '').trim();

  if (!subject || !body) {
    return res.status(400).json({ error: 'Subject and message body are required.' });
  }
  if (!recipientEmail) {
    return res.status(400).json({ error: 'Recipient email is required.' });
  }

  try {
    if (!gmailAccessToken) {
      return res.status(401).json({
        error: 'Gmail permission is required to send automatically. Please authorize Gmail.',
        code: 'GMAIL_AUTH_REQUIRED',
      });
    }

    // Build RFC 2822 message and base64url-encode for Gmail API
    const encodedSubject = `=?utf-8?B?${Buffer.from(subject, 'utf8').toString('base64')}?=`;
    const rawEmail = [
      `To: ${recipientEmail}`,
      `Subject: ${encodedSubject}`,
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset="UTF-8"',
      '',
      body,
    ].join('\r\n');

    const raw = Buffer.from(rawEmail, 'utf8').toString('base64url');

    const gmailResponse = await fetch(
      'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${gmailAccessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw }),
      }
    );

    const gmailData = await gmailResponse.json().catch(() => ({}));

    if (!gmailResponse.ok) {
      if (gmailResponse.status === 401 || gmailResponse.status === 403) {
        return res.status(401).json({
          error:
            gmailData?.error?.message ||
            'Gmail authorization expired or insufficient scope. Please reconnect Gmail.',
          code: 'GMAIL_AUTH_REQUIRED',
        });
      }
      return res.status(502).json({
        error: gmailData?.error?.message || 'Failed to send email via Gmail API.',
      });
    }

    const { data, error } = await supabase
      .from('outreach_drafts')
      .upsert(
        {
          user_id: req.user.uid,
          founder_id: founderId,
          subject,
          body,
          status: 'Test sent',
          notes,
          gmail_message_id: gmailData.id || null,
          gmail_thread_id: gmailData.threadId || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,founder_id' }
      )
      .select()
      .single();

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    return res.json({
      sent: true,
      mode: 'gmail',
      messageId: gmailData.id || null,
      threadId: gmailData.threadId || null,
      draft: mapDraftRow(data),
    });
  } catch (err) {
    console.error('Error sending outreach email via Gmail:', err);
    return res.status(500).json({ error: 'Failed to send outreach email' });
  }
});

// Delete an outreach draft
router.delete('/:founderId', async (req, res) => {
  const { founderId } = req.params;

  try {
    const { error } = await supabase
      .from('outreach_drafts')
      .delete()
      .eq('user_id', req.user.uid)
      .eq('founder_id', founderId);

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    return res.json({ success: true });
  } catch (err) {
    console.error('Error deleting outreach draft:', err);
    return res.status(500).json({ error: 'Failed to delete outreach draft' });
  }
});

module.exports = router;
