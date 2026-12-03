'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Box, Chip, CircularProgress, Dialog, DialogContent, DialogTitle, Divider, IconButton, Stack, Typography } from '@mui/material';
import { useOps } from '../../OpsContext';
import OpsButton from '../../ui/OpsButton';
import OpsField from '../../ui/OpsField';
import ConfirmDialog from '../../ui/ConfirmDialog';
import { affirmAdmin, newKey, usd, when, label, toneFor } from './affirmAdmin';

function dollarsToCents(value) {
  const m = /^\s*\$?(\d{1,7})(?:\.(\d{1,2}))?\s*$/.exec(String(value || ''));
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] || '0').padEnd(2, '0'));
}

function Row({ k, v }) {
  return (
    <Stack direction="row" gap={2} py={0.5}>
      <Typography variant="body2" color="text.secondary" minWidth={150}>
        {k}
      </Typography>
      <Typography variant="body2" sx={{ wordBreak: 'break-word' }}>
        {v ?? '—'}
      </Typography>
    </Stack>
  );
}

const ACTIONS = {
  capture: { title: 'Capture this payment?', confirmLabel: 'Capture', tone: 'primary', text: (tx) => `Captures ${usd(tx.amount_cents)} from Affirm. The invoice becomes PAID only after Affirm confirms the capture.` },
  void: { title: 'Void this authorization?', confirmLabel: 'Void', tone: 'danger', text: () => 'Releases the authorization. The candidate will not be charged. This cannot be undone.' },
  sync: { title: 'Sync with Affirm?', confirmLabel: 'Sync', tone: 'primary', text: () => 'Reads the current state of this transaction from Affirm and applies any differences.' },
  cancel: { title: 'Cancel this invoice?', confirmLabel: 'Cancel invoice', tone: 'danger', text: () => 'Revokes payment links and voids any open authorization. Paid invoices must be refunded instead.' },
  regenerate: { title: 'Issue a new payment link?', confirmLabel: 'Issue new link', tone: 'primary', text: () => 'Creates a new link and revokes all earlier links for this invoice.' },
  revoke: { title: 'Revoke all payment links?', confirmLabel: 'Revoke', tone: 'danger', text: () => 'Existing links stop working immediately. You can issue a new one later.' },
};

export default function AffirmInvoiceDetail({ id, ready, onClose, onChanged, onError }) {
  const { token, setMessage } = useOps();
  const [data, setData] = useState(null);
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  const [newLink, setNewLink] = useState(null);
  const [refund, setRefund] = useState(null);
  const refundKey = useRef('');

  const load = useCallback(async () => {
    try {
      setData(await affirmAdmin(`/invoices/${id}`, { token }));
    } catch (err) {
      onError(err);
      onClose();
    }
  }, [id, token, onError, onClose]);

  useEffect(() => {
    load();
  }, [load]);

  async function run() {
    const { action, tx } = pending;
    setBusy(true);
    try {
      if (action === 'capture') await affirmAdmin(`/transactions/${tx.id}/capture`, { token, method: 'POST' });
      if (action === 'void') await affirmAdmin(`/transactions/${tx.id}/void`, { token, method: 'POST', body: { reason: 'Voided from operations dashboard' } });
      if (action === 'sync') await affirmAdmin(`/transactions/${tx.id}/sync`, { token, method: 'POST' });
      if (action === 'cancel') await affirmAdmin(`/invoices/${id}/cancel`, { token, method: 'POST', body: { reason: 'Cancelled from operations dashboard' } });
      if (action === 'revoke') await affirmAdmin(`/invoices/${id}/revoke-links`, { token, method: 'POST' });
      if (action === 'regenerate') {
        const { link } = await affirmAdmin(`/invoices/${id}/payment-link`, { token, method: 'POST', body: {} });
        setNewLink(link);
      }
      setMessage(`${ACTIONS[action].confirmLabel}: done.`);
    } catch (err) {
      onError(err);
    } finally {
      setBusy(false);
      setPending(null);
      load();
      onChanged();
    }
  }

  async function submitRefund() {
    const cents = dollarsToCents(refund.amount);
    if (!cents) return setRefund((r) => ({ ...r, error: 'Enter an amount such as 100 or 99.50' }));
    if (!refund.reason.trim()) return setRefund((r) => ({ ...r, error: 'Enter a reason' }));
    refundKey.current ||= newKey();
    setBusy(true);
    try {
      const result = await affirmAdmin(`/transactions/${refund.tx.id}/refunds`, {
        token,
        method: 'POST',
        body: { amount_cents: cents, reason: refund.reason.trim() },
        idempotencyKey: refundKey.current,
      });
      refundKey.current = '';
      setRefund(null);
      setMessage(result.refund?.status === 'SUCCEEDED' ? `Refunded ${usd(cents)}.` : 'Refund submitted; its outcome is being confirmed with Affirm.');
      load();
      onChanged();
    } catch (err) {
      // Keep the same key so a retry of this exact refund cannot double-refund.
      setRefund((r) => ({ ...r, error: err.message }));
      if (err.status === 401) onError(err);
    } finally {
      setBusy(false);
    }
  }

  const inv = data?.invoice;
  const open = inv && ['OPEN', 'PAYMENT_PENDING', 'REVIEW_REQUIRED'].includes(inv.status);
  const action = pending && ACTIONS[pending.action];

  return (
    <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="md" scroll="paper">
      <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
        <Box flex={1}>{inv ? `${inv.invoice_number} · ${inv.candidate_name}` : 'Invoice'}</Box>
        <IconButton aria-label="Close" onClick={onClose} disabled={busy}>
          ×
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        {!data ? (
          <Box display="flex" justifyContent="center" py={4}>
            <CircularProgress size={28} />
          </Box>
        ) : (
          <Stack spacing={2.5}>
            <Box>
              <Stack direction="row" gap={1} mb={1} flexWrap="wrap">
                <Chip size="small" color={toneFor(inv.status)} label={label(inv.status)} />
                <Chip size="small" variant="outlined" label={inv.environment} />
                <Chip size="small" variant="outlined" label={inv.source === 'PUBLIC_CHECKOUT' ? 'Public checkout' : 'Admin invoice'} />
              </Stack>
              <Row k="Candidate" v={`${inv.candidate_name} · ${inv.candidate_email}${inv.candidate_phone ? ` · ${inv.candidate_phone}` : ''}`} />
              <Row k="Service" v={inv.service_name} />
              <Row k="Amount" v={usd(inv.amount_cents)} />
              <Row k="Purpose" v={label(inv.payment_purpose)} />
              <Row k="After payment" v={label(inv.fulfillment_type)} />
              <Row k="Created" v={`${when(inv.created_at)} by ${inv.created_by || 'customer'}`} />
              <Row k="Expires" v={when(inv.expires_at)} />
              {inv.paid_at ? <Row k="Paid" v={when(inv.paid_at)} /> : null}
              {inv.status === 'REVIEW_REQUIRED' ? (
                <Alert severity="error" sx={{ mt: 1 }}>
                  This invoice needs review: a payment outcome could not be confirmed automatically. Sync the transaction or run reconciliation before taking further action.
                </Alert>
              ) : null}
            </Box>

            {inv.source === 'ADMIN_GENERATED' ? (
              <Box>
                <Typography fontWeight={700} mb={1}>
                  Payment links
                </Typography>
                {data.links.map((l) => (
                  <Row key={l.id} k={l.revoked_at ? 'Revoked' : new Date(l.expires_at) < new Date() ? 'Expired' : 'Active'} v={`Issued ${when(l.created_at)} · expires ${when(l.expires_at)}${l.last_accessed_at ? ` · last opened ${when(l.last_accessed_at)}` : ''}`} />
                ))}
                {newLink ? (
                  <Alert severity="success" sx={{ mt: 1, wordBreak: 'break-all' }}>
                    New link (shown once): <code>{newLink.payment_url}</code>
                    <Box mt={1}>
                      <OpsButton tone="secondary" onClick={() => navigator.clipboard?.writeText(newLink.payment_url).then(() => setMessage('Link copied.'))}>
                        Copy link
                      </OpsButton>
                    </Box>
                  </Alert>
                ) : null}
                <Stack direction="row" gap={1} mt={1} flexWrap="wrap">
                  <OpsButton tone="secondary" disabled={!ready || inv.status !== 'OPEN'} onClick={() => setPending({ action: 'regenerate' })}>
                    Issue new link
                  </OpsButton>
                  <OpsButton tone="danger" disabled={!data.links.some((l) => !l.revoked_at)} onClick={() => setPending({ action: 'revoke' })}>
                    Revoke links
                  </OpsButton>
                </Stack>
              </Box>
            ) : null}

            <Divider />
            <Box>
              <Typography fontWeight={700} mb={1}>
                Affirm transactions
              </Typography>
              {!data.transactions.length ? <Typography variant="body2" color="text.secondary">No authorization yet.</Typography> : null}
              {data.transactions.map((tx) => {
                const refundable = tx.amount_captured_cents - tx.amount_refunded_cents;
                const txRefunds = data.refunds.filter((r) => r.transaction_id === tx.id);
                const ops = data.operations.filter((o) => o.transaction_id === tx.id && ['PENDING', 'IN_FLIGHT', 'UNKNOWN'].includes(o.operation_status));
                return (
                  <Box key={tx.id} sx={{ border: '1px solid #D8E1F4', borderRadius: 2, p: 2, mb: 1.5 }}>
                    <Stack direction="row" gap={1} mb={1} alignItems="center" flexWrap="wrap">
                      <Chip size="small" color={toneFor(tx.status)} label={label(tx.status)} />
                      <Typography variant="body2" color="text.secondary">
                        {tx.affirm_transaction_id || 'Awaiting Affirm ID'}
                      </Typography>
                    </Stack>
                    <Row k="Authorized" v={`${usd(tx.amount_cents)} · ${when(tx.authorized_at)}`} />
                    <Row k="Captured" v={tx.amount_captured_cents ? `${usd(tx.amount_captured_cents)} · ${when(tx.captured_at)}` : '—'} />
                    <Row k="Refunded" v={usd(tx.amount_refunded_cents)} />
                    {tx.status === 'AUTHORIZED' ? <Row k="Authorization expires" v={when(tx.authorization_expires_at)} /> : null}
                    {tx.failure_code ? <Row k="Issue" v={`${tx.failure_code}${tx.failure_message ? ` · ${tx.failure_message}` : ''}`} /> : null}
                    {ops.length ? (
                      <Alert severity="warning" sx={{ my: 1 }}>
                        {ops.map((o) => `${label(o.operation_type)} ${label(o.operation_status)}${o.error_code ? ` (${o.error_code})` : ''}`).join(' · ')}. Reconciliation will confirm the outcome; do not repeat the action in the Affirm dashboard.
                      </Alert>
                    ) : null}
                    {txRefunds.length ? (
                      <Box mt={1}>
                        {txRefunds.map((r) => (
                          <Row key={r.id} k={`Refund · ${label(r.status)}`} v={`${usd(r.amount_cents)} · ${r.reason} · ${when(r.created_at)}`} />
                        ))}
                      </Box>
                    ) : null}
                    <Stack direction="row" gap={1} mt={1.5} flexWrap="wrap">
                      {tx.status === 'AUTHORIZED' && tx.failure_code !== 'authorization_mismatch' ? (
                        <OpsButton disabled={!ready} onClick={() => setPending({ action: 'capture', tx })}>
                          Capture
                        </OpsButton>
                      ) : null}
                      {tx.status === 'AUTHORIZED' ? (
                        <OpsButton tone="danger" disabled={!ready} onClick={() => setPending({ action: 'void', tx })}>
                          Void
                        </OpsButton>
                      ) : null}
                      {refundable > 0 && ['CAPTURED', 'PARTIALLY_REFUNDED'].includes(tx.status) ? (
                        <OpsButton
                          tone="danger"
                          disabled={!ready}
                          onClick={() => {
                            refundKey.current = '';
                            setRefund({ tx, amount: (refundable / 100).toFixed(2), reason: '', error: '' });
                          }}
                        >
                          Refund
                        </OpsButton>
                      ) : null}
                      {tx.affirm_transaction_id ? (
                        <OpsButton tone="secondary" disabled={!ready} onClick={() => setPending({ action: 'sync', tx })}>
                          Sync
                        </OpsButton>
                      ) : null}
                    </Stack>
                  </Box>
                );
              })}
              {open ? (
                <OpsButton tone="danger" disabled={!ready} onClick={() => setPending({ action: 'cancel' })}>
                  Cancel invoice
                </OpsButton>
              ) : null}
            </Box>

            {data.fulfillment.length ? (
              <Box>
                <Typography fontWeight={700} mb={1}>
                  Fulfillment
                </Typography>
                {data.fulfillment.map((f) => (
                  <Row key={f.id} k={label(f.fulfillment_type)} v={`${label(f.status)}${f.last_error ? ` · ${f.last_error}` : ''}${f.processed_at ? ` · ${when(f.processed_at)}` : ''}`} />
                ))}
              </Box>
            ) : null}

            <Box>
              <Typography fontWeight={700} mb={1}>
                Audit trail
              </Typography>
              {data.audit.map((a) => (
                <Row key={a.id} k={when(a.created_at)} v={`${label(a.event_type)} · ${a.actor_type.toLowerCase()}${a.actor_id ? ` (${a.actor_id})` : ''}`} />
              ))}
            </Box>
          </Stack>
        )}
      </DialogContent>

      <ConfirmDialog
        open={Boolean(pending)}
        title={action?.title}
        description={action?.text(pending?.tx || {})}
        confirmLabel={action?.confirmLabel}
        tone={action?.tone}
        loading={busy}
        onConfirm={run}
        onClose={() => setPending(null)}
      />

      <ConfirmDialog
        open={Boolean(refund)}
        title="Refund through Affirm"
        confirmLabel="Refund"
        loading={busy}
        onConfirm={submitRefund}
        onClose={() => setRefund(null)}
        description={
          refund ? (
            <Stack spacing={2} mt={1}>
              <Typography variant="body2" color="text.secondary">
                Up to {usd(refund.tx.amount_captured_cents - refund.tx.amount_refunded_cents)} can be refunded. Partial and multiple refunds are supported.
              </Typography>
              <OpsField label="Amount (USD)" value={refund.amount} onChange={(e) => { refundKey.current = ''; setRefund((r) => ({ ...r, amount: e.target.value, error: '' })); }} />
              <OpsField label="Reason" value={refund.reason} onChange={(e) => { refundKey.current = ''; setRefund((r) => ({ ...r, reason: e.target.value, error: '' })); }} />
              {refund.error ? <Alert severity="error">{refund.error}</Alert> : null}
            </Stack>
          ) : null
        }
      />
    </Dialog>
  );
}
