'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Box, Chip, CircularProgress, Grid, MenuItem, Stack, Typography } from '@mui/material';
import { useOps } from '../../OpsContext';
import OpsButton from '../../ui/OpsButton';
import OpsField from '../../ui/OpsField';
import PaginationBar from '../../ui/PaginationBar';
import { affirmAdmin, newKey, usd, when, label, toneFor, PURPOSES, FULFILLMENT_TYPES } from './affirmAdmin';
import AffirmInvoiceDetail from './AffirmInvoiceDetail';

const emptyForm = {
  candidate_name: '',
  candidate_email: '',
  candidate_phone: '',
  service_name: '',
  service_description: '',
  amount: '',
  payment_purpose: 'CAREER_SERVICES_INVOICE',
  fulfillment_type: 'CAREER_SERVICES_CONFIRMATION',
  expires_in_hours: '',
};

export default function AffirmInvoices({ status, onError }) {
  const { token, setMessage } = useOps();
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({ status: '', q: '' });
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState(null);
  const [openId, setOpenId] = useState(null);
  const requestKey = useRef('');

  const load = useCallback(
    async (page = 1) => {
      setLoading(true);
      try {
        const qs = new URLSearchParams({ page: String(page), pageSize: '10' });
        if (filter.status) qs.set('status', filter.status);
        if (filter.q) qs.set('q', filter.q);
        const data = await affirmAdmin(`/invoices?${qs}`, { token });
        setItems(data.items);
        setPagination({ page: data.page, pageSize: data.pageSize, total: data.total, totalPages: Math.max(1, Math.ceil(data.total / data.pageSize)) });
      } catch (err) {
        onError(err);
      } finally {
        setLoading(false);
      }
    },
    [token, filter, onError]
  );

  useEffect(() => {
    load(1);
  }, [load]);

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    requestKey.current = '';
  };

  async function create(e) {
    e.preventDefault();
    setCreating(true);
    setErrors({});
    requestKey.current ||= newKey();
    try {
      const body = { ...form, expires_in_hours: form.expires_in_hours ? Number(form.expires_in_hours) : undefined };
      if (!body.candidate_phone) delete body.candidate_phone;
      const result = await affirmAdmin('/invoices', { token, method: 'POST', body, idempotencyKey: requestKey.current });
      setCreated(result);
      setForm(emptyForm);
      requestKey.current = '';
      setMessage(`Invoice ${result.invoice.invoice_number} created.`);
      load(1);
    } catch (err) {
      if (err.details) setErrors(err.details);
      onError(err);
    } finally {
      setCreating(false);
    }
  }

  return (
    <Stack spacing={3}>
      <Box component="form" onSubmit={create} noValidate>
        <Typography fontWeight={700} mb={1.5}>
          Create an invoice
        </Typography>
        {!status.ready ? <Alert severity="info" sx={{ mb: 2 }}>Invoices can be created once the Affirm integration is enabled and configured.</Alert> : null}
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6 }}>
            <OpsField label="Candidate full name" value={form.candidate_name} onChange={set('candidate_name')} error={Boolean(errors.candidate_name)} helperText={errors.candidate_name} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <OpsField label="Candidate email" type="email" value={form.candidate_email} onChange={set('candidate_email')} error={Boolean(errors.candidate_email)} helperText={errors.candidate_email} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <OpsField label="US phone (optional)" value={form.candidate_phone} onChange={set('candidate_phone')} error={Boolean(errors.candidate_phone)} helperText={errors.candidate_phone} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <OpsField label="Amount (USD)" placeholder="1250.00" value={form.amount} onChange={set('amount')} error={Boolean(errors.amount)} helperText={errors.amount || `Between ${usd(status.limits.min_amount_cents)} and ${usd(status.limits.max_amount_cents)}`} />
          </Grid>
          <Grid size={12}>
            <OpsField label="Service name" value={form.service_name} onChange={set('service_name')} error={Boolean(errors.service_name)} helperText={errors.service_name} />
          </Grid>
          <Grid size={12}>
            <OpsField label="Service description (shown to the candidate)" multiline minRows={2} value={form.service_description} onChange={set('service_description')} />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <OpsField select label="Purpose" value={form.payment_purpose} onChange={set('payment_purpose')}>
              {PURPOSES.map((p) => (
                <MenuItem key={p} value={p}>
                  {label(p)}
                </MenuItem>
              ))}
            </OpsField>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <OpsField select label="After payment" value={form.fulfillment_type} onChange={set('fulfillment_type')}>
              {FULFILLMENT_TYPES.map((p) => (
                <MenuItem key={p} value={p}>
                  {label(p)}
                </MenuItem>
              ))}
            </OpsField>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <OpsField label="Link valid for (hours)" placeholder="168" value={form.expires_in_hours} onChange={set('expires_in_hours')} error={Boolean(errors.expires_in_hours)} helperText={errors.expires_in_hours} />
          </Grid>
        </Grid>
        <Box mt={2}>
          <OpsButton type="submit" disabled={creating || !status.ready}>
            {creating ? 'Creating…' : 'Create invoice & payment link'}
          </OpsButton>
        </Box>
        {created?.link ? (
          <Alert severity="success" sx={{ mt: 2, wordBreak: 'break-all' }}>
            Payment link for {created.invoice.invoice_number} (shown once; copy it now):
            <Box component="code" sx={{ display: 'block', mt: 1, p: 1, bgcolor: '#F4F7FC', borderRadius: 1 }}>
              {created.link.payment_url}
            </Box>
            <OpsButton tone="secondary" sx={{ mt: 1 }} onClick={() => navigator.clipboard?.writeText(created.link.payment_url).then(() => setMessage('Link copied.'))}>
              Copy link
            </OpsButton>
          </Alert>
        ) : null}
      </Box>

      <Box>
        <Stack direction={{ xs: 'column', sm: 'row' }} gap={2} mb={2} alignItems={{ sm: 'center' }}>
          <Typography fontWeight={700} flex={1}>
            Invoices
          </Typography>
          <OpsField label="Search name, email or number" value={filter.q} onChange={(e) => setFilter((f) => ({ ...f, q: e.target.value }))} sx={{ maxWidth: 280 }} />
          <OpsField select label="Status" value={filter.status} onChange={(e) => setFilter((f) => ({ ...f, status: e.target.value }))} sx={{ maxWidth: 200 }}>
            <MenuItem value="">All</MenuItem>
            {['OPEN', 'PAYMENT_PENDING', 'PAID', 'PARTIALLY_REFUNDED', 'REFUNDED', 'REVIEW_REQUIRED', 'CANCELLED', 'EXPIRED'].map((s) => (
              <MenuItem key={s} value={s}>
                {label(s)}
              </MenuItem>
            ))}
          </OpsField>
        </Stack>
        {loading ? (
          <Box display="flex" justifyContent="center" py={4}>
            <CircularProgress size={28} />
          </Box>
        ) : (
          <Box sx={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
              <thead>
                <tr style={{ textAlign: 'left', borderBottom: '1px solid #D8E1F4' }}>
                  {['Invoice', 'Candidate', 'Service', 'Amount', 'Status', 'Source', 'Created'].map((h) => (
                    <th key={h} style={{ padding: 10 }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((inv) => (
                  <tr key={inv.id} onClick={() => setOpenId(inv.id)} style={{ borderBottom: '1px solid #EEF2F8', cursor: 'pointer' }}>
                    <td style={{ padding: 10, fontWeight: 600 }}>{inv.invoice_number}</td>
                    <td style={{ padding: 10 }}>
                      {inv.candidate_name}
                      <div style={{ color: '#737373', fontSize: 12 }}>{inv.candidate_email}</div>
                    </td>
                    <td style={{ padding: 10 }}>{inv.service_name}</td>
                    <td style={{ padding: 10 }}>{usd(inv.amount_cents)}</td>
                    <td style={{ padding: 10 }}>
                      <Chip size="small" variant="outlined" color={toneFor(inv.status)} label={label(inv.status)} />
                    </td>
                    <td style={{ padding: 10 }}>{inv.source === 'PUBLIC_CHECKOUT' ? 'Public' : 'Admin'}</td>
                    <td style={{ padding: 10 }}>{when(inv.created_at)}</td>
                  </tr>
                ))}
                {!items.length && (
                  <tr>
                    <td colSpan={7} style={{ padding: 16, color: '#737373' }}>
                      No invoices yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </Box>
        )}
        <PaginationBar pagination={pagination} loading={loading} onPageChange={(p) => load(p)} />
      </Box>
      {openId ? <AffirmInvoiceDetail id={openId} ready={status.ready} onClose={() => setOpenId(null)} onChanged={() => load(pagination?.page || 1)} onError={onError} /> : null}
    </Stack>
  );
}
