'use client';

import { useCallback, useEffect, useState } from 'react';
import { Box, Chip, CircularProgress, MenuItem, Stack, Typography } from '@mui/material';
import { useOps } from '../../OpsContext';
import OpsButton from '../../ui/OpsButton';
import OpsField from '../../ui/OpsField';
import PaginationBar from '../../ui/PaginationBar';
import ConfirmDialog from '../../ui/ConfirmDialog';
import { affirmAdmin, when, label, toneFor } from './affirmAdmin';

const STATUSES = ['PENDING', 'PROCESSING', 'RETRY_PENDING', 'COMPLETED', 'FAILED', 'AWAITING_CONFIGURATION'];

export default function AffirmFulfillment({ onError }) {
  const { token, setMessage } = useOps();
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    async (page = 1) => {
      setLoading(true);
      try {
        const qs = new URLSearchParams({ page: String(page), pageSize: '10' });
        if (statusFilter) qs.set('status', statusFilter);
        const data = await affirmAdmin(`/fulfillment?${qs}`, { token });
        setItems(data.items);
        setPagination({ page: data.page, pageSize: data.pageSize, total: data.total, totalPages: Math.max(1, Math.ceil(data.total / data.pageSize)) });
      } catch (err) {
        onError(err);
      } finally {
        setLoading(false);
      }
    },
    [token, statusFilter, onError]
  );

  useEffect(() => {
    load(1);
  }, [load]);

  async function doRetry() {
    setBusy(true);
    try {
      await affirmAdmin(`/fulfillment/${retry.id}/retry`, { token, method: 'POST' });
      await affirmAdmin('/fulfillment/process', { token, method: 'POST' });
      setMessage('Fulfillment re-queued and processed.');
    } catch (err) {
      onError(err);
    } finally {
      setBusy(false);
      setRetry(null);
      load(pagination?.page || 1);
    }
  }

  async function processNow() {
    setBusy(true);
    try {
      const { result } = await affirmAdmin('/fulfillment/process', { token, method: 'POST' });
      setMessage(`Processed ${result.processed ?? 0} fulfillment event(s).`);
    } catch (err) {
      onError(err);
    } finally {
      setBusy(false);
      load(1);
    }
  }

  return (
    <Stack spacing={2}>
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={2} alignItems={{ sm: 'center' }}>
        <Typography variant="body2" color="text.secondary" flex={1}>
          Each captured payment creates fulfillment events (acknowledgement email plus any configured action). Assessment links stay in &ldquo;Awaiting configuration&rdquo; until an assessment provider is connected.
        </Typography>
        <OpsField select label="Status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} sx={{ maxWidth: 220 }}>
          <MenuItem value="">All</MenuItem>
          {STATUSES.map((s) => (
            <MenuItem key={s} value={s}>
              {label(s)}
            </MenuItem>
          ))}
        </OpsField>
        <OpsButton tone="secondary" disabled={busy} onClick={processNow}>
          Process due now
        </OpsButton>
      </Stack>
      {loading ? (
        <Box display="flex" justifyContent="center" py={4}>
          <CircularProgress size={28} />
        </Box>
      ) : (
        <Stack spacing={1.5}>
          {items.map((f) => (
            <Box key={f.id} sx={{ border: '1px solid #D8E1F4', borderRadius: 2, p: 2 }}>
              <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} justifyContent="space-between">
                <Box>
                  <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
                    <Typography fontWeight={600}>{label(f.fulfillment_type)}</Typography>
                    <Chip size="small" color={toneFor(f.status)} label={label(f.status)} />
                  </Stack>
                  <Typography variant="body2" color="text.secondary">
                    {f.invoice_number ? `${f.invoice_number} · ` : ''}
                    {f.candidate_email || ''} · attempts {f.attempt_count} · created {when(f.created_at)}
                    {f.processed_at ? ` · processed ${when(f.processed_at)}` : ''}
                  </Typography>
                  {f.last_error ? (
                    <Typography variant="body2" color="error.main">
                      {f.last_error}
                    </Typography>
                  ) : null}
                </Box>
                {['FAILED', 'AWAITING_CONFIGURATION'].includes(f.status) ? (
                  <OpsButton tone="secondary" onClick={() => setRetry(f)}>
                    Retry
                  </OpsButton>
                ) : null}
              </Stack>
            </Box>
          ))}
          {!items.length ? <Typography color="text.secondary">No fulfillment events.</Typography> : null}
        </Stack>
      )}
      <PaginationBar pagination={pagination} loading={loading} onPageChange={(p) => load(p)} />
      <ConfirmDialog
        open={Boolean(retry)}
        title="Retry this fulfillment?"
        description={
          retry?.status === 'FAILED'
            ? 'A failed email may already have been delivered if the earlier attempt was interrupted. Retrying can send it again.'
            : 'The action will be attempted again with the current configuration.'
        }
        confirmLabel="Retry"
        tone="primary"
        loading={busy}
        onConfirm={doRetry}
        onClose={() => setRetry(null)}
      />
    </Stack>
  );
}
