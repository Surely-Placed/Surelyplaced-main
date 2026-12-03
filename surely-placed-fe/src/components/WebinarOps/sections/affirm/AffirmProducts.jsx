'use client';

import { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Chip, CircularProgress, FormControlLabel, Grid, MenuItem, Stack, Switch, Typography } from '@mui/material';
import { useOps } from '../../OpsContext';
import OpsButton from '../../ui/OpsButton';
import OpsField from '../../ui/OpsField';
import ConfirmDialog from '../../ui/ConfirmDialog';
import { affirmAdmin, usd, label, PURPOSES, FULFILLMENT_TYPES } from './affirmAdmin';

const blank = {
  slug: '',
  name: '',
  description: '',
  payment_purpose: 'CUSTOM_SERVICE',
  amount: '',
  fulfillment_type: 'ACKNOWLEDGEMENT_EMAIL',
  next_steps: '',
  instructions: '',
  link_url: '',
  is_active: false,
  public_checkout_enabled: false,
};

function toForm(p) {
  return {
    slug: p.slug,
    name: p.name,
    description: p.description,
    payment_purpose: p.payment_purpose,
    amount: (p.amount_cents / 100).toFixed(2),
    fulfillment_type: p.fulfillment_type,
    next_steps: p.fulfillment_config?.next_steps || '',
    instructions: p.fulfillment_config?.instructions || '',
    link_url: p.fulfillment_config?.link_url || '',
    is_active: p.is_active,
    public_checkout_enabled: p.public_checkout_enabled,
  };
}

function toBody(f) {
  const fulfillment_config = {};
  if (f.next_steps.trim()) fulfillment_config.next_steps = f.next_steps;
  if (f.instructions.trim()) fulfillment_config.instructions = f.instructions;
  if (f.link_url.trim()) fulfillment_config.link_url = f.link_url.trim();
  return {
    slug: f.slug,
    name: f.name,
    description: f.description,
    payment_purpose: f.payment_purpose,
    amount: f.amount,
    fulfillment_type: f.fulfillment_type,
    fulfillment_config,
    is_active: f.is_active,
    public_checkout_enabled: f.public_checkout_enabled,
  };
}

export default function AffirmProducts({ status, onError }) {
  const { token, setMessage } = useOps();
  const [items, setItems] = useState(null);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blank);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [confirmPublic, setConfirmPublic] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await affirmAdmin('/products?pageSize=50', { token });
      setItems(data.items);
    } catch (err) {
      onError(err);
    }
  }, [token, onError]);

  useEffect(() => {
    load();
  }, [load]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  function startEdit(product) {
    setEditing(product ? product.id : 'new');
    setForm(product ? toForm(product) : blank);
    setErrors({});
  }

  async function save() {
    setSaving(true);
    setErrors({});
    try {
      const body = toBody(form);
      if (editing === 'new') await affirmAdmin('/products', { token, method: 'POST', body });
      else await affirmAdmin(`/products/${editing}`, { token, method: 'PATCH', body });
      setMessage('Product saved.');
      setEditing(null);
      load();
    } catch (err) {
      if (err.details) setErrors(err.details);
      onError(err);
    } finally {
      setSaving(false);
      setConfirmPublic(false);
    }
  }

  function submit(e) {
    e.preventDefault();
    if (form.is_active && form.public_checkout_enabled) setConfirmPublic(true);
    else save();
  }

  if (!items) {
    return (
      <Box display="flex" justifyContent="center" py={4}>
        <CircularProgress size={28} />
      </Box>
    );
  }

  return (
    <Stack spacing={3}>
      <Alert severity="info">
        Products power the public &ldquo;Pay with Affirm&rdquo; pages. Prices are set only here and are always read from the server. A product is purchasable only when it is active, public checkout is on for it, and AFFIRM_PUBLIC_CHECKOUT_ENABLED is true
        {status.public_checkout_enabled ? '' : ' (currently off)'}.
      </Alert>

      {editing ? (
        <Box component="form" onSubmit={submit} noValidate>
          <Typography fontWeight={700} mb={1.5}>
            {editing === 'new' ? 'New product' : 'Edit product'}
          </Typography>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <OpsField label="Name" value={form.name} onChange={set('name')} error={Boolean(errors.name)} helperText={errors.name} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <OpsField label="URL slug" value={form.slug} onChange={set('slug')} error={Boolean(errors.slug)} helperText={errors.slug || `/pay/affirm/service/${form.slug || 'your-slug'}`} />
            </Grid>
            <Grid size={12}>
              <OpsField label="Description" multiline minRows={2} value={form.description} onChange={set('description')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <OpsField label="Price (USD)" value={form.amount} onChange={set('amount')} error={Boolean(errors.amount)} helperText={errors.amount || `Between ${usd(status.limits.min_amount_cents)} and ${usd(status.limits.max_amount_cents)}`} />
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
            <Grid size={12}>
              <OpsField label="Next steps (included in the confirmation email)" multiline minRows={2} value={form.next_steps} onChange={set('next_steps')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <OpsField label="Instructions (optional)" multiline minRows={2} value={form.instructions} onChange={set('instructions')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <OpsField
                label="Scheduling / onboarding link (optional, https)"
                value={form.link_url}
                onChange={set('link_url')}
                error={Boolean(errors['fulfillment_config.link_url'])}
                helperText={errors['fulfillment_config.link_url'] || 'Leave blank if not yet configured; the candidate will be told the team will follow up.'}
              />
            </Grid>
            <Grid size={12}>
              <FormControlLabel control={<Switch checked={form.is_active} onChange={set('is_active')} />} label="Active" />
              <FormControlLabel control={<Switch checked={form.public_checkout_enabled} onChange={set('public_checkout_enabled')} />} label="Public checkout page" />
            </Grid>
          </Grid>
          <Stack direction="row" gap={1} mt={2}>
            <OpsButton type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save product'}
            </OpsButton>
            <OpsButton tone="secondary" disabled={saving} onClick={() => setEditing(null)}>
              Cancel
            </OpsButton>
          </Stack>
        </Box>
      ) : (
        <Box>
          <OpsButton onClick={() => startEdit(null)}>New product</OpsButton>
        </Box>
      )}

      <Stack spacing={1.5}>
        {items.map((p) => (
          <Box key={p.id} sx={{ border: '1px solid #D8E1F4', borderRadius: 2, p: 2 }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} justifyContent="space-between" alignItems={{ sm: 'center' }}>
              <Box>
                <Typography fontWeight={700}>
                  {p.name} · {usd(p.amount_cents)}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  /pay/affirm/service/{p.slug} · {label(p.fulfillment_type)}
                </Typography>
                <Stack direction="row" gap={1} mt={1}>
                  <Chip size="small" color={p.is_active ? 'success' : 'default'} label={p.is_active ? 'Active' : 'Inactive'} />
                  <Chip size="small" variant="outlined" label={p.public_checkout_enabled ? 'Public' : 'Invoice only'} />
                </Stack>
              </Box>
              <OpsButton tone="secondary" onClick={() => startEdit(p)}>
                Edit
              </OpsButton>
            </Stack>
          </Box>
        ))}
        {!items.length ? <Typography color="text.secondary">No products configured yet.</Typography> : null}
      </Stack>

      <ConfirmDialog
        open={confirmPublic}
        title="Publish this product?"
        description={`Anyone with the link will be able to pay ${form.amount ? `$${form.amount}` : 'this price'} with Affirm once public checkout is enabled. Confirm the price and service details are final.`}
        confirmLabel="Save & publish"
        tone="primary"
        loading={saving}
        onConfirm={save}
        onClose={() => setConfirmPublic(false)}
      />
    </Stack>
  );
}
