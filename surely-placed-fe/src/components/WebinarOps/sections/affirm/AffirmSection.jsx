'use client';

import { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Chip, CircularProgress, Stack, Tab, Tabs, Typography } from '@mui/material';
import { useOps } from '../../OpsContext';
import OpsCard from '../../ui/OpsCard';
import OpsButton from '../../ui/OpsButton';
import ConfirmDialog from '../../ui/ConfirmDialog';
import { affirmAdmin, label } from './affirmAdmin';
import AffirmInvoices from './AffirmInvoices';
import AffirmProducts from './AffirmProducts';
import AffirmFulfillment from './AffirmFulfillment';

export default function AffirmSection() {
  const { token, logout, setMessage, setError } = useOps();
  const [status, setStatus] = useState(null);
  const [locked, setLocked] = useState(null);
  const [tab, setTab] = useState(0);
  const [confirmReconcile, setConfirmReconcile] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleError = useCallback(
    (err) => {
      if (err.status === 401) return logout();
      setError(err.message);
    },
    [logout, setError]
  );

  const loadStatus = useCallback(async () => {
    try {
      setStatus(await affirmAdmin('/status', { token }));
      setLocked(null);
    } catch (err) {
      if (err.code === 'admin_auth_not_hardened') setLocked(err.problems || []);
      else handleError(err);
    }
  }, [token, handleError]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  async function reconcile() {
    setBusy(true);
    try {
      const { result } = await affirmAdmin('/reconcile', { token, method: 'POST' });
      if (result.skipped) setMessage('Another reconciliation is already running.');
      else setMessage(`Reconciliation finished: ${result.operations.length} pending operation(s) checked, ${result.transactions.changed.length} transaction(s) updated.`);
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(false);
      setConfirmReconcile(false);
    }
  }

  if (locked) {
    return (
      <OpsCard>
        <Typography fontWeight={700} mb={1}>
          Affirm payments
        </Typography>
        <Alert severity="error">
          Affirm administration is locked until the admin credentials are hardened:
          <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
            {locked.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </Alert>
      </OpsCard>
    );
  }
  if (!status) {
    return (
      <OpsCard>
        <Box display="flex" justifyContent="center" py={4}>
          <CircularProgress size={28} />
        </Box>
      </OpsCard>
    );
  }

  return (
    <Stack spacing={2}>
      <OpsCard>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} gap={2}>
          <Box>
            <Typography fontWeight={700} fontSize={18}>
              Affirm payments
            </Typography>
            <Stack direction="row" gap={1} mt={1} flexWrap="wrap">
              <Chip size="small" color={status.ready ? 'success' : 'default'} label={status.ready ? 'Enabled' : status.enabled ? 'Not ready' : 'Disabled'} />
              <Chip size="small" color={status.environment === 'production' ? 'error' : 'warning'} variant="outlined" label={status.environment === 'production' ? 'Production' : 'Sandbox'} />
              <Chip size="small" variant="outlined" label={`Capture: ${status.capture_mode}`} />
              <Chip size="small" variant="outlined" label={`Public checkout ${status.public_checkout_enabled ? 'on' : 'off'}`} />
              <Chip size="small" variant="outlined" label={`Fulfillment ${status.fulfillment_enabled ? 'on' : 'off'}`} />
            </Stack>
          </Box>
          <OpsButton tone="secondary" disabled={!status.ready || busy} onClick={() => setConfirmReconcile(true)}>
            Reconcile with Affirm
          </OpsButton>
        </Stack>
        {status.problems?.length ? (
          <Alert severity="warning" sx={{ mt: 2 }}>
            {status.problems.map((p) => (
              <div key={p}>{p}</div>
            ))}
          </Alert>
        ) : null}
        {status.requested_capture_mode !== status.capture_mode ? (
          <Alert severity="info" sx={{ mt: 2 }}>
            Automatic capture was requested but stays manual in production until Affirm approves it ({label('AFFIRM_PRODUCTION_AUTO_CAPTURE_APPROVED')}).
          </Alert>
        ) : null}
      </OpsCard>

      <OpsCard sx={{ p: { xs: 1.5, md: 2 } }}>
        <Tabs value={tab} onChange={(_e, v) => setTab(v)} variant="scrollable" allowScrollButtonsMobile sx={{ mb: 2 }}>
          <Tab label="Invoices & payments" />
          <Tab label="Products" />
          <Tab label="Fulfillment" />
        </Tabs>
        {tab === 0 && <AffirmInvoices status={status} onError={handleError} />}
        {tab === 1 && <AffirmProducts status={status} onError={handleError} />}
        {tab === 2 && <AffirmFulfillment onError={handleError} />}
      </OpsCard>

      <ConfirmDialog
        open={confirmReconcile}
        title="Reconcile with Affirm?"
        description="This reads the current state of pending and recent Affirm transactions and applies any differences (captures, voids, expiries, refunds made in the Affirm dashboard). It never creates new charges."
        confirmLabel="Reconcile"
        tone="primary"
        loading={busy}
        onConfirm={reconcile}
        onClose={() => setConfirmReconcile(false)}
      />
    </Stack>
  );
}
